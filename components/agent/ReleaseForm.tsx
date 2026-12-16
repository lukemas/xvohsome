"use client";

import { useState } from "react";
import { Button, Field, Input, Select, Textarea } from "./ui";
import { splitList } from "@/lib/agent/validation";
import type { ReleaseDetail } from "@/lib/agent/types";

export type ReleaseFormValues = {
  title: string;
  releaseType: string;
  artistName: string;
  releaseDate: string;
  genres: string;
  bpm: string;
  mood: string;
  description: string;
  marketingNotes: string;
  campaignStatus: string;
  spotifyUrl: string;
  youtubeUrl: string;
  bandcampUrl: string;
};

export function emptyReleaseForm(artistName: string): ReleaseFormValues {
  return {
    title: "",
    releaseType: "single",
    artistName,
    releaseDate: "",
    genres: "",
    bpm: "",
    mood: "",
    description: "",
    marketingNotes: "",
    campaignStatus: "draft",
    spotifyUrl: "",
    youtubeUrl: "",
    bandcampUrl: "",
  };
}

export function releaseToForm(release: ReleaseDetail): ReleaseFormValues {
  return {
    title: release.title,
    releaseType: release.releaseType,
    artistName: release.artistName,
    releaseDate: release.releaseDate ?? "",
    genres: release.genres.join(", "),
    bpm: release.bpm ? String(release.bpm) : "",
    mood: release.mood,
    description: release.description,
    marketingNotes: release.marketingNotes,
    campaignStatus: release.campaignStatus,
    spotifyUrl: release.spotifyUrl,
    youtubeUrl: release.youtubeUrl,
    bandcampUrl: release.streamingLinks.bandcamp ?? "",
  };
}

export function formToPayload(values: ReleaseFormValues) {
  return {
    title: values.title,
    releaseType: values.releaseType,
    artistName: values.artistName,
    releaseDate: values.releaseDate,
    genres: splitList(values.genres),
    bpm: values.bpm ? Number(values.bpm) : null,
    mood: values.mood,
    description: values.description,
    marketingNotes: values.marketingNotes,
    campaignStatus: values.campaignStatus,
    spotifyUrl: values.spotifyUrl,
    youtubeUrl: values.youtubeUrl,
    streamingLinks: values.bandcampUrl ? { bandcamp: values.bandcampUrl } : {},
  };
}

export function ReleaseForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial: ReleaseFormValues;
  submitLabel: string;
  onSubmit: (values: ReleaseFormValues) => Promise<void>;
}) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function set<K extends keyof ReleaseFormValues>(key: K, value: ReleaseFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save release.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
      <Field label="Title">
        <Input value={values.title} onChange={(e) => set("title", e.target.value)} required />
      </Field>
      <Field label="Type">
        <Select value={values.releaseType} onChange={(e) => set("releaseType", e.target.value)}>
          <option value="single">Single</option>
          <option value="ep">EP</option>
          <option value="lp">LP</option>
          <option value="compilation">Compilation</option>
        </Select>
      </Field>
      <Field label="Artist name">
        <Input value={values.artistName} onChange={(e) => set("artistName", e.target.value)} required />
      </Field>
      <Field label="Release date">
        <Input type="date" value={values.releaseDate} onChange={(e) => set("releaseDate", e.target.value)} />
      </Field>
      <Field label="Genres" hint="Comma-separated">
        <Input value={values.genres} onChange={(e) => set("genres", e.target.value)} />
      </Field>
      <Field label="BPM">
        <Input type="number" min={1} max={300} value={values.bpm} onChange={(e) => set("bpm", e.target.value)} />
      </Field>
      <Field label="Mood / atmosphere">
        <Input value={values.mood} onChange={(e) => set("mood", e.target.value)} />
      </Field>
      <Field label="Campaign status">
        <Select value={values.campaignStatus} onChange={(e) => set("campaignStatus", e.target.value)}>
          <option value="draft">Draft</option>
          <option value="planning">Planning</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="complete">Complete</option>
        </Select>
      </Field>
      <Field label="Spotify URL">
        <Input value={values.spotifyUrl} onChange={(e) => set("spotifyUrl", e.target.value)} />
      </Field>
      <Field label="YouTube URL">
        <Input value={values.youtubeUrl} onChange={(e) => set("youtubeUrl", e.target.value)} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Bandcamp or other streaming URL">
          <Input value={values.bandcampUrl} onChange={(e) => set("bandcampUrl", e.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Description">
          <Textarea value={values.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Marketing notes">
          <Textarea value={values.marketingNotes} onChange={(e) => set("marketingNotes", e.target.value)} />
        </Field>
      </div>
      {error ? <p className="md:col-span-2 text-sm text-[#e2c4c8]">{error}</p> : null}
      <div className="md:col-span-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
