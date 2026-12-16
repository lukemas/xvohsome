"use client";

import { useCallback, useEffect, useState } from "react";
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
import type { ContentItem } from "@/lib/agent/phase2-types";

export default function ContentStudioPage() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    platform: "instagram",
    contentType: "post",
    title: "",
    caption: "",
    hashtags: "",
    visualDirection: "",
    cta: "",
  });

  const selected = items.find((item) => item.id === selectedId) || null;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/content");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load content.");
      setItems(body.items);
      if (body.items[0] && !selectedId) setSelectedId(body.items[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load content.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
    // intentionally only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createDraft(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: form.platform,
          contentType: form.contentType,
          title: form.title,
          caption: form.caption,
          hashtags: form.hashtags
            .split(/[\s,]+/)
            .map((tag) => tag.replace(/^#/, "").trim())
            .filter(Boolean),
          visualDirection: form.visualDirection,
          cta: form.cta,
          status: "draft",
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not create draft.");
      setNotice("Draft created.");
      setForm({
        platform: "instagram",
        contentType: "post",
        title: "",
        caption: "",
        hashtags: "",
        visualDirection: "",
        cta: "",
      });
      setSelectedId(body.item.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create draft.");
    } finally {
      setBusy(false);
    }
  }

  async function submitForApproval(item: ContentItem) {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/agent/content/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "pending_approval" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not submit for approval.");
      setNotice("Sent to Approvals. Nothing was published.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit for approval.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading content studio" />;
  if (error && items.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Phase 2"
        title="Content Studio"
        description="Draft and review platform-adapted content. Generation runs in n8n with OpenAI. Publishing is not available yet."
        actions={
          <Button type="button" variant="ghost" onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="No auto-publish"
          detail="Submitting for approval only creates an approval request. Social OAuth publishing lands later."
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Manual draft</h2>
          <form className="space-y-3" onSubmit={createDraft}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Platform">
                <Select
                  value={form.platform}
                  onChange={(e) => setForm((prev) => ({ ...prev, platform: e.target.value }))}
                >
                  <option value="instagram">Instagram</option>
                  <option value="tiktok">TikTok</option>
                  <option value="youtube">YouTube</option>
                  <option value="facebook">Facebook</option>
                  <option value="other">Other</option>
                </Select>
              </Field>
              <Field label="Type">
                <Select
                  value={form.contentType}
                  onChange={(e) => setForm((prev) => ({ ...prev, contentType: e.target.value }))}
                >
                  <option value="post">Post</option>
                  <option value="reel">Reel</option>
                  <option value="story">Story</option>
                  <option value="short">Short</option>
                  <option value="video">Video</option>
                  <option value="carousel">Carousel</option>
                  <option value="other">Other</option>
                </Select>
              </Field>
            </div>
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
            <Field label="Hashtags" hint="Comma or space separated.">
              <Input
                value={form.hashtags}
                onChange={(e) => setForm((prev) => ({ ...prev, hashtags: e.target.value }))}
              />
            </Field>
            <Field label="Visual direction">
              <Textarea
                value={form.visualDirection}
                onChange={(e) => setForm((prev) => ({ ...prev, visualDirection: e.target.value }))}
              />
            </Field>
            <Field label="CTA">
              <Input
                value={form.cta}
                onChange={(e) => setForm((prev) => ({ ...prev, cta: e.target.value }))}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save draft"}
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Library</h2>
          {items.length === 0 ? (
            <EmptyState
              title="No content items"
              detail="Create a manual draft or generate content from an approved campaign strategy."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-xl border px-3 py-2 text-left ${
                        selectedId === item.id
                          ? "border-[#a894b0]/50 bg-[#8d7a98]/15"
                          : "border-white/8 hover:bg-white/4"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-[#ece8e4]">
                          {item.platform} · {item.contentType}
                        </span>
                        <StatusPill>{item.status}</StatusPill>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[#8f8a86]">
                        {item.title || item.caption || "Untitled"}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
              {selected ? (
                <div className="rounded-xl border border-white/8 p-3">
                  <div className="flex flex-wrap gap-2">
                    <StatusPill>{selected.platform}</StatusPill>
                    <StatusPill>{selected.contentType}</StatusPill>
                    <StatusPill>{selected.status}</StatusPill>
                  </div>
                  <h3 className="mt-3 text-sm text-[#ece8e4]">{selected.title || "Untitled"}</h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#d8d2cc]">
                    {selected.caption || "No caption."}
                  </p>
                  {selected.hashtags.length ? (
                    <p className="mt-3 text-xs text-[#a894b0]">
                      {selected.hashtags.map((tag) => `#${tag}`).join(" ")}
                    </p>
                  ) : null}
                  {selected.visualDirection ? (
                    <p className="mt-3 text-xs text-[#8f8a86]">{selected.visualDirection}</p>
                  ) : null}
                  {selected.status === "draft" || selected.status === "rejected" ? (
                    <Button
                      className="mt-4"
                      type="button"
                      disabled={busy}
                      onClick={() => void submitForApproval(selected)}
                    >
                      Submit for approval
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
