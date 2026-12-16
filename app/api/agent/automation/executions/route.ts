import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { listExecutions } from "@/lib/agent/n8n/store";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const executions = await listExecutions(session.workspaceId, 50);
    return NextResponse.json({ executions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list executions.";
    return jsonError(message, 500);
  }
}
