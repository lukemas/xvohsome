import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import {
  listCuratorContacts,
  listCurators,
  upsertCurator,
  upsertCuratorContact,
} from "@/lib/agent/phase3";
import { curatorContactSchema, curatorSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const [curators, contacts] = await Promise.all([
      listCurators(session.workspaceId),
      listCuratorContacts(session.workspaceId),
    ]);
    return NextResponse.json({ curators, contacts });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list curators.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const body = await request.json();
    if (body?.contactType && body?.value) {
      const parsed = curatorContactSchema.safeParse(body);
      if (!parsed.success) return jsonError(zodError(parsed.error));
      if (parsed.data.verificationStatus === "verified" && !parsed.data.sourceUrl) {
        return jsonError("Verified contacts require a source URL. Guessed emails are not accepted.", 400);
      }
      const id = await upsertCuratorContact({
        workspaceId: session.workspaceId,
        ...parsed.data,
      });
      const contacts = await listCuratorContacts(session.workspaceId);
      return NextResponse.json({ id, contacts }, { status: 201 });
    }

    const parsed = curatorSchema.safeParse(body);
    if (!parsed.success) return jsonError(zodError(parsed.error));
    if (!parsed.data.name && !parsed.data.spotifyUsername) {
      return jsonError("Provide a curator name or Spotify username.");
    }
    const id = await upsertCurator({
      workspaceId: session.workspaceId,
      ...parsed.data,
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "curator.upserted",
      summary: `Curator saved: ${parsed.data.name || parsed.data.spotifyUsername}.`,
      entityType: "curator",
      entityId: id,
    });
    const curators = await listCurators(session.workspaceId);
    return NextResponse.json({ id, curators }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save curator.";
    return jsonError(message, 500);
  }
}
