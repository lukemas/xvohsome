"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Button,
  Field,
  Input,
  PageHeader,
  Panel,
  StatusPill,
  Textarea,
  UnavailableState,
} from "@/components/agent/ui";
import type { ContentItem } from "@/lib/agent/phase2-types";
import type { CoverConcept } from "@/lib/agent/social-planner";
import type { ReleaseDetail } from "@/lib/agent/types";

type Step = "track" | "review" | "schedule" | "done";

type EditableDraft = {
  contentItemId: string;
  platform: string;
  contentType: string;
  title: string;
  caption: string;
  hashtags: string;
  videoConcept: string;
  visualDirection: string;
  cta: string;
  scheduledFor: string;
};

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultScheduleSlots(): string[] {
  const base = new Date();
  base.setMinutes(0, 0, 0);
  base.setHours(base.getHours() + 24);
  return [0, 2, 4].map((offsetHours) => {
    const d = new Date(base);
    d.setHours(d.getHours() + offsetHours);
    return toLocalInputValue(d);
  });
}

export default function SocialPlannerPage() {
  const [step, setStep] = useState<Step>("track");
  const [trackTitle, setTrackTitle] = useState("");
  const [mood, setMood] = useState("");
  const [wavFile, setWavFile] = useState<File | null>(null);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [release, setRelease] = useState<ReleaseDetail | null>(null);
  const [trackId, setTrackId] = useState<string | null>(null);
  const [cover, setCover] = useState<CoverConcept | null>(null);
  const [drafts, setDrafts] = useState<EditableDraft[]>([]);
  const [submitForApproval, setSubmitForApproval] = useState(true);

  const stepLabel = useMemo(() => {
    if (step === "track") return "1 / 3 · Track";
    if (step === "review") return "2 / 3 · Materials";
    if (step === "schedule") return "3 / 3 · Schedule";
    return "Done";
  }, [step]);

  async function generatePack(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const genRes = await fetch("/api/agent/planner/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackTitle: trackTitle.trim(),
          mood: mood.trim() || undefined,
          createRelease: true,
        }),
      });
      const genBody = await genRes.json();
      if (!genRes.ok) throw new Error(genBody.error || "Could not generate planner pack.");

      const nextRelease = genBody.release as ReleaseDetail;
      const nextTrackId = String(genBody.trackId);
      setRelease(nextRelease);
      setTrackId(nextTrackId);
      setCover(genBody.cover as CoverConcept);

      if (wavFile) {
        const form = new FormData();
        form.set("file", wavFile);
        form.set("kind", "audio");
        form.set("releaseId", nextRelease.id);
        form.set("trackId", nextTrackId);
        const up = await fetch("/api/agent/media", { method: "POST", body: form });
        const upBody = await up.json();
        if (!up.ok) throw new Error(upBody.error || "WAV upload failed.");
        setRelease(upBody.release);
      }

      if (artworkFile) {
        const form = new FormData();
        form.set("file", artworkFile);
        form.set("kind", "artwork");
        form.set("releaseId", nextRelease.id);
        const up = await fetch("/api/agent/media", { method: "POST", body: form });
        const upBody = await up.json();
        if (!up.ok) throw new Error(upBody.error || "Artwork upload failed.");
        setRelease(upBody.release);
      }

      const slots = defaultScheduleSlots();
      const items = (genBody.items as ContentItem[]).map((item, index) => ({
        contentItemId: item.id,
        platform: item.platform,
        contentType: item.contentType,
        title: item.title,
        caption: item.caption,
        hashtags: item.hashtags.map((tag) => `#${tag}`).join(" "),
        videoConcept: item.videoConcept,
        visualDirection: item.visualDirection,
        cta: item.cta,
        scheduledFor: slots[index] || slots[0],
      }));
      setDrafts(items);
      setNotice((genBody.notes as string[] | undefined)?.[0] || "Drafts ready.");
      setStep("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate planner pack.");
    } finally {
      setBusy(false);
    }
  }

  async function saveSchedule(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/planner/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: drafts.map((draft) => ({
            contentItemId: draft.contentItemId,
            title: draft.title,
            caption: draft.caption,
            hashtags: draft.hashtags
              .split(/[\s,]+/)
              .map((tag) => tag.replace(/^#/, "").trim())
              .filter(Boolean),
            videoConcept: draft.videoConcept,
            visualDirection: draft.visualDirection,
            cta: draft.cta,
            scheduledFor: draft.scheduledFor
              ? new Date(draft.scheduledFor).toISOString()
              : null,
            submitForApproval,
          })),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not schedule.");
      setNotice(body.note || "Scheduled.");
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule.");
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(id: string, patch: Partial<EditableDraft>) {
    setDrafts((prev) => prev.map((row) => (row.contentItemId === id ? { ...row, ...patch } : row)));
  }

  return (
    <div>
      <PageHeader
        eyebrow="Social Planner"
        title="From WAV to scheduled posts"
        description="Upload a track, generate Reel / Short / TikTok drafts with captions and tags, then put them on the calendar. Live publish still goes through Approvals + connected accounts."
        actions={<StatusPill>{stepLabel}</StatusPill>}
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="What is automated vs what still needs wiring"
          detail="Captions, hashtags, cover prompt, and calendar rows are created here. Vertical video files and live Instagram / YouTube / TikTok posts need n8n generate/publish workflows and OAuth accounts under Social Accounts."
        />
      </div>

      {step === "track" ? (
        <Panel>
          <form className="space-y-4" onSubmit={generatePack}>
            <Field label="Track title">
              <Input
                value={trackTitle}
                onChange={(e) => setTrackTitle(e.target.value)}
                placeholder="e.g. Soft Static"
                required
              />
            </Field>
            <Field label="Mood (optional)">
              <Input
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="dreamy, late-night, dusty…"
              />
            </Field>
            <Field label="WAV / MP3">
              <Input
                type="file"
                accept=".wav,.mp3,audio/wav,audio/mpeg"
                onChange={(e) => setWavFile(e.target.files?.[0] || null)}
              />
            </Field>
            <Field label="Cover artwork (optional — or generate later from the prompt)">
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setArtworkFile(e.target.files?.[0] || null)}
              />
            </Field>
            <Button type="submit" disabled={busy || !trackTitle.trim()}>
              {busy ? "Generating…" : "Generate cover direction + SM drafts"}
            </Button>
          </form>
        </Panel>
      ) : null}

      {step === "review" ? (
        <div className="space-y-4">
          {cover ? (
            <Panel>
              <h2 className="text-sm font-medium text-[#ece8e4]">{cover.title}</h2>
              <p className="mt-2 text-sm text-[#b7b1ab]">{cover.notes}</p>
              <Textarea className="mt-3" readOnly rows={4} value={cover.prompt} />
              {release ? (
                <p className="mt-3 text-xs text-[#8f8a86]">
                  Release{" "}
                  <Link href={`/agent/releases/${release.id}`} className="text-[#cfc6d4] hover:underline">
                    {release.title}
                  </Link>
                  {trackId ? ` · track ${trackId.slice(0, 8)}` : null}
                  {release.artworkAssetId ? " · artwork uploaded" : " · no artwork file yet"}
                </p>
              ) : null}
              <div className="mt-4 flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setStep("track")} disabled={busy}>
                  Back
                </Button>
                <Button type="button" onClick={() => setStep("schedule")} disabled={busy}>
                  Continue to schedule
                </Button>
              </div>
            </Panel>
          ) : null}

          {drafts.map((draft) => (
            <Panel key={draft.contentItemId}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-sm font-medium capitalize text-[#ece8e4]">
                  {draft.platform} · {draft.contentType}
                </h2>
                <StatusPill>draft</StatusPill>
              </div>
              <div className="space-y-3">
                <Field label="Title">
                  <Input
                    value={draft.title}
                    onChange={(e) => updateDraft(draft.contentItemId, { title: e.target.value })}
                  />
                </Field>
                <Field label="Caption">
                  <Textarea
                    rows={5}
                    value={draft.caption}
                    onChange={(e) => updateDraft(draft.contentItemId, { caption: e.target.value })}
                  />
                </Field>
                <Field label="Hashtags">
                  <Input
                    value={draft.hashtags}
                    onChange={(e) => updateDraft(draft.contentItemId, { hashtags: e.target.value })}
                  />
                </Field>
                <Field label="Video concept">
                  <Textarea
                    rows={3}
                    value={draft.videoConcept}
                    onChange={(e) => updateDraft(draft.contentItemId, { videoConcept: e.target.value })}
                  />
                </Field>
                <Field label="Visual direction">
                  <Textarea
                    rows={3}
                    value={draft.visualDirection}
                    onChange={(e) =>
                      updateDraft(draft.contentItemId, { visualDirection: e.target.value })
                    }
                  />
                </Field>
              </div>
            </Panel>
          ))}
        </div>
      ) : null}

      {step === "schedule" ? (
        <Panel>
          <form className="space-y-4" onSubmit={saveSchedule}>
            {drafts.map((draft) => (
              <Field key={draft.contentItemId} label={`${draft.platform} publish at`}>
                <Input
                  type="datetime-local"
                  value={draft.scheduledFor}
                  onChange={(e) => updateDraft(draft.contentItemId, { scheduledFor: e.target.value })}
                  required
                />
              </Field>
            ))}
            <label className="flex items-center gap-2 text-sm text-[#b7b1ab]">
              <input
                type="checkbox"
                checked={submitForApproval}
                onChange={(e) => setSubmitForApproval(e.target.checked)}
              />
              Send all drafts to Approvals (required before real publish)
            </label>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setStep("review")} disabled={busy}>
                Back
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save schedule"}
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      {step === "done" ? (
        <Panel>
          <h2 className="text-sm font-medium text-[#ece8e4]">Pack is on the calendar</h2>
          <p className="mt-2 text-sm text-[#b7b1ab]">
            Drafts are saved
            {submitForApproval ? " and waiting in Approvals" : ""}. After approval, queue publish from
            Calendar once Social Accounts + n8n publish workflows are connected — the app never invents a
            published post.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/agent/approvals">
              <Button type="button">Open Approvals</Button>
            </Link>
            <Link href="/agent/calendar">
              <Button type="button" variant="ghost">
                Open Calendar
              </Button>
            </Link>
            <Link href="/agent/content">
              <Button type="button" variant="ghost">
                Content Studio
              </Button>
            </Link>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setStep("track");
                setTrackTitle("");
                setMood("");
                setWavFile(null);
                setArtworkFile(null);
                setRelease(null);
                setTrackId(null);
                setCover(null);
                setDrafts([]);
                setNotice(null);
                setError(null);
              }}
            >
              Plan another track
            </Button>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
