import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { createApprovalRequest, getContentItem, updateContentItem } from "@/lib/agent/phase2";
import { contentUpdateSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const item = await getContentItem(session.workspaceId, id);
    if (!item) return jsonError("Content item not found.", 404);
    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load content.";
    return jsonError(message, 500);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getContentItem(session.workspaceId, id);
    if (!existing) return jsonError("Content item not found.", 404);
    const parsed = contentUpdateSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    await updateContentItem(session.workspaceId, id, parsed.data);

    if (parsed.data.status === "pending_approval" && existing.status !== "pending_approval") {
      await createApprovalRequest({
        workspaceId: session.workspaceId,
        entityType: "content_item",
        entityId: id,
        title: `Review content: ${parsed.data.title || existing.title || existing.platform}`,
        summary: existing.caption.slice(0, 280) || "Content submitted for approval.",
      });
    }

    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "content.updated",
      summary: `Content updated (${existing.platform}).`,
      entityType: "content_item",
      entityId: id,
    });
    const item = await getContentItem(session.workspaceId, id);
    return NextResponse.json({ item });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update content.";
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getContentItem(session.workspaceId, id);
    if (!existing) return jsonError("Content item not found.", 404);
    await sql(`delete from content_items where workspace_id = $1 and id = $2`, [
      session.workspaceId,
      id,
    ]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete content.";
    return jsonError(message, 500);
  }
}
