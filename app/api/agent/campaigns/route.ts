import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { createCampaign, getCampaign, listCampaigns } from "@/lib/agent/phase2";
import { getRelease } from "@/lib/agent/queries";
import { campaignSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const campaigns = await listCampaigns(session.workspaceId);
    return NextResponse.json({ campaigns });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list campaigns.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = campaignSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));

    if (parsed.data.releaseId) {
      const release = await getRelease(session.workspaceId, parsed.data.releaseId);
      if (!release) return jsonError("Release not found.", 404);
    }

    const id = await createCampaign({
      workspaceId: session.workspaceId,
      releaseId: parsed.data.releaseId,
      title: parsed.data.title,
      objective: parsed.data.objective,
      status: parsed.data.status,
      notes: parsed.data.notes,
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "campaign.created",
      summary: `Campaign created: ${parsed.data.title}.`,
      entityType: "campaign",
      entityId: id,
    });
    const campaign = await getCampaign(session.workspaceId, id);
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create campaign.";
    return jsonError(message, 500);
  }
}
