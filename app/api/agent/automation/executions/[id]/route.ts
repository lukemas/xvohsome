import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getExecution } from "@/lib/agent/n8n/store";
import { sql } from "@/lib/agent/db";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const execution = await getExecution(session.workspaceId, id);
    if (!execution) return jsonError("Execution not found.", 404);
    const errors = await sql(
      `select id, node_name, error_code, detail, retryable, created_at
       from workflow_errors
       where workspace_id = $1 and execution_id = $2
       order by created_at asc`,
      [session.workspaceId, id],
    );
    return NextResponse.json({ execution, errors });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load execution.";
    return jsonError(message, 500);
  }
}
