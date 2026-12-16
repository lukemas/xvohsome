import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import {
  createOutreachCampaign,
  listOutreachCampaigns,
  listOutreachMessages,
} from "@/lib/agent/phase3";
import { outreachCampaignSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status") || undefined;
    const [campaigns, messages] = await Promise.all([
      listOutreachCampaigns(session.workspaceId),
      listOutreachMessages(session.workspaceId, status ? { status: status as never } : undefined),
    ]);
    return NextResponse.json({ campaigns, messages });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list outreach.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = outreachCampaignSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const id = await createOutreachCampaign({
      workspaceId: session.workspaceId,
      ...parsed.data,
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "outreach.campaign_created",
      summary: `Outreach campaign created: ${parsed.data.title}.`,
      entityType: "outreach_campaign",
      entityId: id,
    });
    const campaigns = await listOutreachCampaigns(session.workspaceId);
    return NextResponse.json({ id, campaigns }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create outreach campaign.";
    return jsonError(message, 500);
  }
}
