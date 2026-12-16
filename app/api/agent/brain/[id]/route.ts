import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { deleteBrainEntry, listBrainEntries, updateBrainEntry } from "@/lib/agent/phase2";
import { brainUpdateSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    const parsed = brainUpdateSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    await updateBrainEntry(session.workspaceId, id, parsed.data);
    const entries = await listBrainEntries(session.workspaceId);
    return NextResponse.json({ entries });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update brain entry.";
    return jsonError(message, 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const { id } = await params;
    await deleteBrainEntry(session.workspaceId, id);
    const entries = await listBrainEntries(session.workspaceId);
    return NextResponse.json({ entries });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete brain entry.";
    return jsonError(message, 500);
  }
}
