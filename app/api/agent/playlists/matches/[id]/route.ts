import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { listPlaylistMatches, updatePlaylistMatchAdjustment } from "@/lib/agent/phase3";
import { matchAdjustmentSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const parsed = matchAdjustmentSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    await updatePlaylistMatchAdjustment(
      session.workspaceId,
      id,
      parsed.data.manualAdjustment,
      parsed.data.notes,
    );
    const matches = await listPlaylistMatches(session.workspaceId);
    return NextResponse.json({ matches });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update match.";
    return jsonError(message, 500);
  }
}
