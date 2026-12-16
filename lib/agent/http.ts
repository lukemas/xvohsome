import { NextResponse } from "next/server";
import { getRequestSession, type AgentSession } from "./auth";

export async function requireApiSession(): Promise<AgentSession | NextResponse> {
  try {
    const session = await getRequestSession();
    if (!session) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }
    return session;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication failed.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export function isSession(value: AgentSession | NextResponse): value is AgentSession {
  return !(value instanceof NextResponse);
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
