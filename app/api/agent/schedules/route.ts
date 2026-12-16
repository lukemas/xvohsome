import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getWorkflowDefinition } from "@/lib/agent/n8n/registry";
import { deleteScheduledTask, listScheduledTasks, upsertScheduledTask } from "@/lib/agent/phase5";
import { z } from "zod";
import { zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

const scheduleSchema = z.object({
  id: z.string().uuid().optional(),
  workflowKey: z.string().trim().min(1).max(120),
  cronExpression: z.string().trim().max(120).optional(),
  runAt: z
    .string()
    .trim()
    .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), "Use an ISO date-time.")
    .nullable()
    .optional(),
  enabled: z.boolean().optional(),
  notes: z.string().max(2000).optional(),
});

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const tasks = await listScheduledTasks(session.workspaceId);
    return NextResponse.json({
      tasks,
      note: "Schedules are mirrored for UI visibility. n8n Cron remains the runner when enabled.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list schedules.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = scheduleSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    if (!getWorkflowDefinition(parsed.data.workflowKey)) {
      return jsonError("Unknown workflow key.", 400);
    }
    const id = await upsertScheduledTask({
      workspaceId: session.workspaceId,
      id: parsed.data.id,
      workflowKey: parsed.data.workflowKey,
      cronExpression: parsed.data.cronExpression,
      runAt: parsed.data.runAt || null,
      enabled: parsed.data.enabled,
      notes: parsed.data.notes,
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "schedule.saved",
      summary: `Schedule saved for ${parsed.data.workflowKey}.`,
      entityType: "scheduled_task",
      entityId: id,
    });
    const tasks = await listScheduledTasks(session.workspaceId);
    return NextResponse.json({ id, tasks }, { status: parsed.data.id ? 200 : 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save schedule.";
    return jsonError(message, 500);
  }
}

export async function DELETE(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) return jsonError("id is required.");
    await deleteScheduledTask(session.workspaceId, id);
    const tasks = await listScheduledTasks(session.workspaceId);
    return NextResponse.json({ ok: true, tasks });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete schedule.";
    return jsonError(message, 500);
  }
}
