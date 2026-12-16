import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { listApprovals } from "@/lib/agent/phase2";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status") || undefined;
    const approvals = await listApprovals(
      session.workspaceId,
      status as "pending" | "approved" | "rejected" | "cancelled" | undefined,
    );
    return NextResponse.json({ approvals });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list approvals.";
    return jsonError(message, 500);
  }
}
