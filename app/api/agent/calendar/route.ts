import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { listPublicationQueue, listScheduledPosts, upsertScheduledPost } from "@/lib/agent/phase4";
import { schedulePostSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const url = new URL(request.url);
    const from = url.searchParams.get("from") || undefined;
    const to = url.searchParams.get("to") || undefined;
    const [posts, queue] = await Promise.all([
      listScheduledPosts(session.workspaceId, { from, to }),
      listPublicationQueue(session.workspaceId),
    ]);
    return NextResponse.json({ posts, queue });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load calendar.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = schedulePostSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const id = await upsertScheduledPost({
      workspaceId: session.workspaceId,
      platform: parsed.data.platform,
      socialAccountId: parsed.data.socialAccountId,
      contentItemId: parsed.data.contentItemId,
      title: parsed.data.title,
      caption: parsed.data.caption,
      scheduledFor: parsed.data.scheduledFor,
      status: parsed.data.status ?? (parsed.data.scheduledFor ? "scheduled" : "draft"),
    });
    const posts = await listScheduledPosts(session.workspaceId);
    return NextResponse.json({ id, posts }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not schedule post.";
    return jsonError(message, 500);
  }
}
