import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import {
  createBrainEntry,
  ensureBrainSeededFromProfile,
  listBrainEntries,
} from "@/lib/agent/phase2";
import { brainEntrySchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    await ensureBrainSeededFromProfile(session.workspaceId);
    const entries = await listBrainEntries(session.workspaceId);
    return NextResponse.json({ entries });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load Artist Brain.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = brainEntrySchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const id = await createBrainEntry({
      workspaceId: session.workspaceId,
      category: parsed.data.category,
      title: parsed.data.title,
      body: parsed.data.body,
      tags: parsed.data.tags,
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "brain.created",
      summary: `Artist Brain entry added: ${parsed.data.title}.`,
      entityType: "artist_brain_entry",
      entityId: id,
    });
    const entries = await listBrainEntries(session.workspaceId);
    return NextResponse.json({ id, entries }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create brain entry.";
    return jsonError(message, 500);
  }
}
