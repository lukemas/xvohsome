import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { createContentItem, getContentItem, listContentItems } from "@/lib/agent/phase2";
import { contentItemSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const url = new URL(request.url);
    const campaignId = url.searchParams.get("campaignId") || undefined;
    const status = url.searchParams.get("status") || undefined;
    const items = await listContentItems(session.workspaceId, {
      campaignId,
      status: status as never,
    });
    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list content.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = contentItemSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const id = await createContentItem({
      workspaceId: session.workspaceId,
      ...parsed.data,
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "content.created",
      summary: `Content draft created for ${parsed.data.platform}.`,
      entityType: "content_item",
      entityId: id,
    });
    const item = await getContentItem(session.workspaceId, id);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create content.";
    return jsonError(message, 500);
  }
}
