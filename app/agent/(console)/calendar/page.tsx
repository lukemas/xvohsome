"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Panel,
  Select,
  StatusPill,
  Textarea,
  UnavailableState,
} from "@/components/agent/ui";
import type { PublicationQueueItem, ScheduledPost } from "@/lib/agent/phase4-types";
import type { ContentItem } from "@/lib/agent/phase2-types";

export default function CalendarPage() {
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [queue, setQueue] = useState<PublicationQueueItem[]>([]);
  const [approvedContent, setApprovedContent] = useState<ContentItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    platform: "instagram",
    contentItemId: "",
    title: "",
    caption: "",
    scheduledFor: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [calRes, contentRes] = await Promise.all([
        fetch("/api/agent/calendar"),
        fetch("/api/agent/content?status=approved"),
      ]);
      const calBody = await calRes.json();
      const contentBody = await contentRes.json();
      if (!calRes.ok) throw new Error(calBody.error || "Could not load calendar.");
      if (!contentRes.ok) throw new Error(contentBody.error || "Could not load content.");
      setPosts(calBody.posts);
      setQueue(calBody.queue);
      setApprovedContent(contentBody.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load calendar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<string, ScheduledPost[]>();
    for (const post of posts) {
      const day = (post.scheduledFor || post.createdAt).slice(0, 10);
      const list = map.get(day) || [];
      list.push(post);
      map.set(day, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [posts]);

  async function createSchedule(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: form.platform,
          contentItemId: form.contentItemId || null,
          title: form.title,
          caption: form.caption,
          scheduledFor: form.scheduledFor || null,
          status: form.scheduledFor ? "scheduled" : "draft",
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not schedule.");
      setPosts(body.posts);
      setForm({ platform: "instagram", contentItemId: "", title: "", caption: "", scheduledFor: "" });
      setNotice("Saved to calendar. Publishing still requires n8n + a connected account.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule.");
    } finally {
      setBusy(false);
    }
  }

  async function queuePublish(contentItemId: string, platform: string) {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/publications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentItemId,
          platform,
          triggerNow: true,
        }),
      });
      const body = await res.json();
      setNotice(body.error || body.note || `Queued ${platform}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Queue failed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading calendar" />;
  if (error && posts.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Phase 4"
        title="Calendar"
        description="Scheduled publications and queue status from real workspace rows. No invented posts."
        actions={
          <Link href="/agent/content">
            <Button type="button" variant="ghost">
              Content Studio
            </Button>
          </Link>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="Publish only with a real platform response"
          detail="Queueing starts n8n when configured. Published entries appear only after callbacks include a real post id or URL."
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Schedule entry</h2>
          <form className="space-y-3" onSubmit={createSchedule}>
            <Field label="Platform">
              <Select
                value={form.platform}
                onChange={(e) => setForm((prev) => ({ ...prev, platform: e.target.value }))}
              >
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="facebook">Facebook</option>
              </Select>
            </Field>
            <Field label="Approved content">
              <Select
                value={form.contentItemId}
                onChange={(e) => setForm((prev) => ({ ...prev, contentItemId: e.target.value }))}
              >
                <option value="">None</option>
                {approvedContent.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.platform} · {item.title || item.caption.slice(0, 40) || item.id.slice(0, 8)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Title">
              <Input
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              />
            </Field>
            <Field label="Caption">
              <Textarea
                value={form.caption}
                onChange={(e) => setForm((prev) => ({ ...prev, caption: e.target.value }))}
              />
            </Field>
            <Field label="Scheduled for" hint="Local ISO datetime, optional.">
              <Input
                type="datetime-local"
                value={form.scheduledFor}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    scheduledFor: e.target.value ? new Date(e.target.value).toISOString() : "",
                  }))
                }
              />
            </Field>
            <Button type="submit" disabled={busy}>
              Save schedule
            </Button>
          </form>

          <h2 className="mb-3 mt-6 text-sm font-medium text-[#ece8e4]">Approved → publish now</h2>
          {approvedContent.length === 0 ? (
            <EmptyState title="No approved content" detail="Approve drafts in Approvals / Content Studio first." />
          ) : (
            <ul className="space-y-2">
              {approvedContent.slice(0, 8).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/8 px-3 py-2">
                  <span className="text-sm text-[#d8d2cc]">
                    {item.platform} · {item.title || item.caption.slice(0, 32) || "Untitled"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void queuePublish(item.id, item.platform === "other" ? "instagram" : item.platform)}
                  >
                    Queue
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel>
            <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Schedule</h2>
            {grouped.length === 0 ? (
              <EmptyState title="Nothing scheduled" detail="Add a schedule entry or queue approved content." />
            ) : (
              <ul className="space-y-4">
                {grouped.map(([day, dayPosts]) => (
                  <li key={day}>
                    <p className="mb-2 text-xs uppercase tracking-[0.16em] text-[#8f8a86]">{day}</p>
                    <ul className="space-y-2">
                      {dayPosts.map((post) => (
                        <li key={post.id} className="rounded-xl border border-white/8 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm text-[#ece8e4]">
                              {post.platform} · {post.title || "Untitled"}
                            </p>
                            <StatusPill>{post.status}</StatusPill>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs text-[#8f8a86]">{post.caption || "—"}</p>
                          {post.externalUrl ? (
                            <a
                              href={post.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-block text-xs text-[#a894b0]"
                            >
                              Live post
                            </a>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Publication queue</h2>
            {queue.length === 0 ? (
              <EmptyState title="Queue empty" detail="Queued jobs appear here before/while n8n publishes." />
            ) : (
              <ul className="space-y-2">
                {queue.map((item) => (
                  <li key={item.id} className="flex items-center justify-between rounded-xl border border-white/8 px-3 py-2">
                    <span className="text-sm text-[#d8d2cc]">
                      {item.platform} · {item.entityType || "item"}
                    </span>
                    <StatusPill>{item.status}</StatusPill>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
