import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getCampaign, listContentItems, updateCampaign } from "@/lib/agent/phase2";
import { campaignUpdateSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const campaign = await getCampaign(session.workspaceId, id);
    if (!campaign) return jsonError("Campaign not found.", 404);
    const content = await listContentItems(session.workspaceId, { campaignId: id });
    return NextResponse.json({ campaign, content });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load campaign.";
    return jsonError(message, 500);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getCampaign(session.workspaceId, id);
    if (!existing) return jsonError("Campaign not found.", 404);
    const parsed = campaignUpdateSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    await updateCampaign(session.workspaceId, id, parsed.data);
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "campaign.updated",
      summary: `Campaign updated: ${parsed.data.title || existing.title}.`,
      entityType: "campaign",
      entityId: id,
    });
    const campaign = await getCampaign(session.workspaceId, id);
    return NextResponse.json({ campaign });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update campaign.";
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getCampaign(session.workspaceId, id);
    if (!existing) return jsonError("Campaign not found.", 404);
    await sql(`delete from campaigns where workspace_id = $1 and id = $2`, [
      session.workspaceId,
      id,
    ]);
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "campaign.deleted",
      summary: `Campaign deleted: ${existing.title}.`,
      entityType: "campaign",
      entityId: id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete campaign.";
    return jsonError(message, 500);
  }
}
