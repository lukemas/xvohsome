import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { createApprovalRequest } from "@/lib/agent/phase2";
import { getOutreachMessage, listOutreachMessages, updateOutreachMessage } from "@/lib/agent/phase3";
import { outreachMessageUpdateSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const existing = await getOutreachMessage(session.workspaceId, id);
    if (!existing) return jsonError("Outreach message not found.", 404);
    const parsed = outreachMessageUpdateSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));

    // Hard rule: this app never auto-sends. Reject attempts to mark as sent unless explicit.
    if (parsed.data.status === "sent") {
      return jsonError(
        "Sending is not automated in Phase 3. Mark drafts as approved, then send manually outside the agent if needed.",
        409,
      );
    }

    await updateOutreachMessage(session.workspaceId, id, parsed.data);

    if (parsed.data.status === "draft_prepared" || parsed.data.status === "ready_for_pitching") {
      await createApprovalRequest({
        workspaceId: session.workspaceId,
        entityType: "outreach_message",
        entityId: id,
        title: `Review outreach: ${parsed.data.subject || existing.subject || existing.curatorName || "draft"}`,
        summary: (parsed.data.body || existing.body).slice(0, 280) || "Outreach draft ready for review.",
      });
    }

    if (parsed.data.status === "approved") {
      await recordActivity({
        workspaceId: session.workspaceId,
        actorUserId: session.user.id,
        eventType: "outreach.approved",
        summary: `Outreach draft approved. Not sent automatically.`,
        entityType: "outreach_message",
        entityId: id,
      });
    }

    const messages = await listOutreachMessages(session.workspaceId);
    return NextResponse.json({ messages });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update outreach message.";
    return jsonError(message, 500);
  }
}
