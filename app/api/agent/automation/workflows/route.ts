import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, n8nConfigured } from "@/lib/agent/n8n/client";
import { listWorkflows } from "@/lib/agent/n8n/store";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const workflows = await listWorkflows();
    return NextResponse.json({
      n8n: getN8nHealthSnapshot(n8nConfigured() ? null : null),
      workflows,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list workflows.";
    return jsonError(message, 500);
  }
}
