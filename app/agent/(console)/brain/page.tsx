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
} from "@/components/agent/ui";
import type { BrainEntry } from "@/lib/agent/phase2-types";

const CATEGORIES = [
  "biography",
  "identity",
  "genre",
  "release",
  "track",
  "visual",
  "brand",
  "communication",
  "campaign",
  "content_example",
  "other",
] as const;

export default function ArtistBrainPage() {
  const [entries, setEntries] = useState<BrainEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    category: "other" as (typeof CATEGORIES)[number],
    title: "",
    body: "",
    tags: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/brain");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load Artist Brain.");
      setEntries(body.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Artist Brain.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createEntry(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: form.category,
          title: form.title,
          body: form.body,
          tags: form.tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not create entry.");
      setEntries(body.entries);
      setForm({ category: "other", title: "", body: "", tags: "" });
      setNotice("Entry added. Strategy workflows can read Artist Brain via n8n payloads.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create entry.");
    } finally {
      setBusy(false);
    }
  }

  async function removeEntry(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/agent/brain/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not delete entry.");
      setEntries(body.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete entry.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading Artist Brain" />;
  if (error && entries.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Knowledge base"
        title="Artist Brain"
        description="Persistent context for campaign generation. Seeded from Artist Profile when empty; editable thereafter."
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Add entry</h2>
          <form className="space-y-3" onSubmit={createEntry}>
            <Field label="Category">
              <Select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    category: e.target.value as (typeof CATEGORIES)[number],
                  }))
                }
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Title">
              <Input
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                required
              />
            </Field>
            <Field label="Body">
              <Textarea
                value={form.body}
                onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
              />
            </Field>
            <Field label="Tags" hint="Comma separated.">
              <Input
                value={form.tags}
                onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Add entry"}
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Entries</h2>
          {entries.length === 0 ? (
            <EmptyState title="Brain is empty" detail="Add entries or save an Artist Profile to seed defaults." />
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => (
                <li key={entry.id} className="rounded-xl border border-white/8 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap gap-2">
                        <StatusPill>{entry.category}</StatusPill>
                        {entry.tags.map((tag) => (
                          <StatusPill key={tag}>{tag}</StatusPill>
                        ))}
                      </div>
                      <p className="mt-2 text-sm text-[#ece8e4]">{entry.title}</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#cfc8c2]">
                        {entry.body || "—"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void removeEntry(entry.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
