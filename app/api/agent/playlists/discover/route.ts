import { NextResponse } from "next/server";
import { z } from "zod";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured, triggerN8nWebhook } from "@/lib/agent/n8n/client";
import { getWorkflowDefinition } from "@/lib/agent/n8n/registry";
import { createExecution, getWorkflowByKey, updateExecution } from "@/lib/agent/n8n/store";
import { buildPhase2TriggerContext } from "@/lib/agent/phase2-trigger";
import { listPlaylistMatches, listPlaylists } from "@/lib/agent/phase3";
import { runLocalPlaylistDiscovery } from "@/lib/agent/playlist-discovery";
import { spotifyConfigured, spotifyStatus } from "@/lib/agent/spotify";
import { zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

const discoverSchema = z.object({
  releaseId: z.string().uuid().optional(),
  query: z.string().trim().max(200).optional(),
  preferN8n: z.boolean().optional(),
  extractContacts: z.boolean().optional(),
  scoreMatches: z.boolean().optional(),
});

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  return NextResponse.json({
    spotify: spotifyStatus(),
    n8n: getN8nHealthSnapshot(null),
    discoveryReady: spotifyConfigured() || n8nConfigured(),
    note: spotifyConfigured()
      ? "Local Spotify discovery is ready."
      : n8nConfigured()
        ? "n8n is configured; discovery will run via the Spotify playlist discovery workflow."
        : "Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET (or configure n8n) to run discovery.",
  });
}

/**
 * Run playlist discovery.
 * Prefer n8n when preferN8n/n8n-only is requested and configured.
 * Otherwise use Spotify Client Credentials on the app when secrets exist.
 */
export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;

  try {
    const parsed = discoverSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return jsonError(zodError(parsed.error));

    const preferN8n = Boolean(parsed.data.preferN8n);
    const useN8n = preferN8n ? n8nConfigured() : n8nConfigured() && !spotifyConfigured();

    if (useN8n) {
      const def = getWorkflowDefinition("spotify_playlist_discovery");
      const workflow = await getWorkflowByKey("spotify_playlist_discovery");
      if (!def || !workflow) return jsonError("Workflow registry missing.", 500);
      const ctx = await buildPhase2TriggerContext({
        workspaceId: session.workspaceId,
        workflowKey: "spotify_playlist_discovery",
        entityType: parsed.data.releaseId ? "release" : null,
        entityId: parsed.data.releaseId,
        payload: {
          releaseId: parsed.data.releaseId,
          query: parsed.data.query,
          source: "playlists_discover_api",
        },
      });
      const appBase = process.env.APP_BASE_URL?.trim()?.replace(/\/$/, "") || "";
      const callbackUrl = appBase ? `${appBase}/api/agent/automation/callbacks` : "";
      const executionId = await createExecution({
        workspaceId: session.workspaceId,
        workflowId: String(workflow.id),
        workflowKey: "spotify_playlist_discovery",
        status: "queued",
        triggeredByUserId: session.user.id,
        triggerSource: "ui",
        entityType: ctx.entityType,
        entityId: ctx.entityId,
        payload: ctx.input,
        idempotencyKey: `discover:${session.workspaceId}:${parsed.data.releaseId || "all"}:${Date.now()}`,
      });
      const triggered = await triggerN8nWebhook({
        webhookPath: String(workflow.n8n_webhook_path || def.n8nWebhookPath),
        payload: {
          executionId,
          workspaceId: session.workspaceId,
          workflowKey: "spotify_playlist_discovery",
          callbackUrl,
          input: ctx.input,
          entityType: ctx.entityType,
          entityId: ctx.entityId,
        },
      });
      if (!triggered.ok) {
        await updateExecution(executionId, {
          status: triggered.unavailable ? "unavailable" : "failed",
          errorMessage: triggered.error,
          finished: true,
        });
        return NextResponse.json(
          {
            mode: "n8n",
            execution: { id: executionId, status: triggered.unavailable ? "unavailable" : "failed" },
            error: triggered.error,
            n8n: getN8nHealthSnapshot(triggered.unavailable ? false : null),
            spotify: spotifyStatus(),
          },
          { status: triggered.unavailable ? 503 : 502 },
        );
      }
      await updateExecution(executionId, {
        status: "running",
        n8nExecutionId: triggered.n8nExecutionId,
      });
      return NextResponse.json({
        mode: "n8n",
        execution: { id: executionId, status: "running", n8nExecutionId: triggered.n8nExecutionId },
        n8n: getN8nHealthSnapshot(true),
        spotify: spotifyStatus(),
      });
    }

    if (!spotifyConfigured()) {
      return NextResponse.json(
        {
          mode: "unavailable",
          error:
            "Playlist discovery needs Spotify credentials on the app (SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET) or a configured n8n instance.",
          spotify: spotifyStatus(),
          n8n: getN8nHealthSnapshot(null),
        },
        { status: 503 },
      );
    }

    const result = await runLocalPlaylistDiscovery({
      workspaceId: session.workspaceId,
      releaseId: parsed.data.releaseId,
      query: parsed.data.query,
      extractContacts: parsed.data.extractContacts,
      scoreMatches: parsed.data.scoreMatches,
    });

    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "playlist.discovery_completed",
      summary: `Spotify discovery found ${result.found} playlist(s) via ${result.queries.length} quer${result.queries.length === 1 ? "y" : "ies"}.`,
      entityType: parsed.data.releaseId ? "release" : "playlist",
      entityId: parsed.data.releaseId || result.playlistIds[0] || undefined,
    });

    const [playlists, matches] = await Promise.all([
      listPlaylists(session.workspaceId),
      listPlaylistMatches(
        session.workspaceId,
        parsed.data.releaseId ? { releaseId: parsed.data.releaseId } : undefined,
      ),
    ]);

    return NextResponse.json({
      mode: "spotify_local",
      found: result.found,
      playlistIds: result.playlistIds,
      matchIds: result.matchIds,
      contactIds: result.contactIds,
      queries: result.queries,
      playlists,
      matches,
      spotify: spotifyStatus(),
      n8n: getN8nHealthSnapshot(null),
      note: "Contacts extracted from playlist descriptions stay unverified. No emails are invented.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Discovery failed.";
    return jsonError(message, 500);
  }
}
