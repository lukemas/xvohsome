import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import {
  createApprovalRequest,
  getContentItem,
  updateContentItem,
} from "@/lib/agent/phase2";
import { upsertScheduledPost } from "@/lib/agent/phase4";
import { plannerScheduleSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

/** Save edits, put posts on the calendar, optionally send to Approvals. Does not publish live. */
export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;

  try {
    const parsed = plannerScheduleSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));

    const results: Array<{
      contentItemId: string;
      scheduledPostId: string | null;
      status: string;
      approvalCreated: boolean;
    }> = [];

    for (const row of parsed.data.items) {
      const existing = await getContentItem(session.workspaceId, row.contentItemId);
      if (!existing) return jsonError(`Content item not found: ${row.contentItemId}`, 404);

      const scheduledFor =
        row.scheduledFor === undefined || row.scheduledFor === "" ? null : row.scheduledFor;
      const submit = Boolean(row.submitForApproval);
      const nextStatus = submit ? "pending_approval" : existing.status;

      await updateContentItem(session.workspaceId, row.contentItemId, {
        title: row.title,
        caption: row.caption,
        hashtags: row.hashtags,
        videoConcept: row.videoConcept,
        visualDirection: row.visualDirection,
        cta: row.cta,
        recommendedPublishAt: scheduledFor,
        status: submit ? "pending_approval" : undefined,
      });

      let approvalCreated = false;
      if (submit && existing.status !== "pending_approval") {
        await createApprovalRequest({
          workspaceId: session.workspaceId,
          entityType: "content_item",
          entityId: row.contentItemId,
          title: `Review planner content: ${row.title || existing.title || existing.platform}`,
          summary: (row.caption || existing.caption).slice(0, 280) || "Planner pack submitted for approval.",
        });
        approvalCreated = true;
      }

      let scheduledPostId: string | null = null;
      if (scheduledFor) {
        scheduledPostId = await upsertScheduledPost({
          workspaceId: session.workspaceId,
          platform: existing.platform,
          contentItemId: row.contentItemId,
          title: row.title ?? existing.title,
          caption: row.caption ?? existing.caption,
          scheduledFor,
          status: "scheduled",
          payload: { source: "social_planner" },
        });
      }

      results.push({
        contentItemId: row.contentItemId,
        scheduledPostId,
        status: nextStatus,
        approvalCreated,
      });
    }

    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "planner.scheduled",
      summary: `Social planner scheduled ${results.length} platform draft(s).`,
      entityType: "content_item",
      entityId: results[0]?.contentItemId,
    });

    return NextResponse.json({
      results,
      note: "Calendar entries saved. Live publish still requires Approvals + connected social accounts + n8n publish workflows.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not schedule planner pack.";
    return jsonError(message, 500);
  }
}
