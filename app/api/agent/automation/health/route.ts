import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getN8nHealthSnapshot, probeN8nReachable, n8nConfigured } from "@/lib/agent/n8n/client";
import { ensureWorkflowRegistry } from "@/lib/agent/n8n/store";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    await ensureWorkflowRegistry();
    const reachable = n8nConfigured() ? await probeN8nReachable() : null;
    return NextResponse.json({
      n8n: getN8nHealthSnapshot(reachable),
      openai: {
        location: "n8n_only",
        status: "unavailable",
        detail:
          "OpenAI credentials belong in n8n for strategy and content workflows. The Next.js app does not call OpenAI directly.",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load automation health.";
    return jsonError(message, 500);
  }
}
