"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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
  StatusPill,
  UnavailableState,
} from "@/components/agent/ui";
import type { ReleaseDetail } from "@/lib/agent/types";

export default function ReleaseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [release, setRelease] = useState<ReleaseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [trackTitle, setTrackTitle] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/agent/releases/${params.id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load release.");
      setRelease(body.release);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load release.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addTrack(event: React.FormEvent) {
    event.preventDefault();
    setBusy("track");
    setError(null);
    try {
      const res = await fetch(`/api/agent/releases/${params.id}/tracks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trackTitle }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not add track.");
      setRelease(body.release);
      setTrackTitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add track.");
    } finally {
      setBusy(null);
    }
  }

  async function upload(kind: "artwork" | "audio", file: File, trackId?: string) {
    setBusy(kind + (trackId ?? ""));
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("kind", kind);
      form.set("releaseId", params.id);
      if (trackId) form.set("trackId", trackId);
      const res = await fetch("/api/agent/media", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Upload failed.");
      setRelease(body.release);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(null);
    }
  }

  async function removeTrack(trackId: string) {
    setBusy(trackId);
    try {
      const res = await fetch(`/api/agent/tracks/${trackId}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not delete track.");
      setRelease(body.release);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete track.");
    } finally {
      setBusy(null);
    }
  }

  async function removeRelease() {
    if (!confirm("Delete this release and its tracks?")) return;
    const res = await fetch(`/api/agent/releases/${params.id}`, { method: "DELETE" });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error || "Could not delete release.");
      return;
    }
    router.push("/agent/releases");
  }

  async function startCampaignPipeline(workflowKey: "release_campaign_trigger" | "ai_marketing_strategy") {
    setBusy(workflowKey);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/automation/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowKey,
          entityType: "release",
          entityId: params.id,
          input: { releaseId: params.id },
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setNotice(body.error || "Workflow did not start.");
      } else if (body.campaignId) {
        setNotice(`Campaign ${body.campaignId.slice(0, 8)}… · workflow ${body.execution?.status}.`);
        router.push(`/agent/campaigns/${body.campaignId}`);
        return;
      } else {
        setNotice(`Workflow ${workflowKey}: ${body.execution?.status}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start workflow.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <LoadingState label="Loading release" />;
  if (error && !release) return <ErrorState message={error} onRetry={load} />;
  if (!release) return <ErrorState message="Release not found." />;

  return (
    <div>
      <PageHeader
        eyebrow={release.releaseType}
        title={release.title}
        description={release.description || "No description yet."}
        actions={
          <>
            <Button
              type="button"
              disabled={busy === "release_campaign_trigger"}
              onClick={() => void startCampaignPipeline("release_campaign_trigger")}
            >
              {busy === "release_campaign_trigger" ? "Starting…" : "Start campaign"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy === "ai_marketing_strategy"}
              onClick={() => void startCampaignPipeline("ai_marketing_strategy")}
            >
              {busy === "ai_marketing_strategy" ? "Starting…" : "Generate strategy"}
            </Button>
            <Link href={`/agent/releases/${release.id}/edit`}>
              <Button type="button" variant="ghost">
                Edit
              </Button>
            </Link>
            <Button type="button" variant="danger" onClick={removeRelease}>
              Delete
            </Button>
          </>
        }
      />
      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Panel>
          {release.artworkAssetId ? (
            // Authenticated media route; not a public static file.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/agent/media/${release.artworkAssetId}`}
              alt={`${release.title} artwork`}
              className="mb-3 aspect-square w-full rounded-xl object-cover"
            />
          ) : (
            <div className="mb-3 flex aspect-square items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-[#8f8a86]">
              No artwork
            </div>
          )}
          <Field label="Artwork">
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload("artwork", file);
              }}
            />
          </Field>
          {busy === "artwork" ? <p className="mt-2 text-xs text-[#9a958f]">Uploading artwork…</p> : null}
        </Panel>

        <div className="space-y-4">
          <Panel>
            <div className="flex flex-wrap gap-2">
              <StatusPill>{release.campaignStatus}</StatusPill>
              <StatusPill>{release.releaseDate || "No date"}</StatusPill>
              {release.bpm ? <StatusPill>{release.bpm} BPM</StatusPill> : null}
            </div>
            <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">Artist</dt>
                <dd className="mt-1 text-[#ece8e4]">{release.artistName}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">Mood</dt>
                <dd className="mt-1 text-[#ece8e4]">{release.mood || "—"}</dd>
              </div>
              <div className="md:col-span-2">
                <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">Genres</dt>
                <dd className="mt-1 text-[#ece8e4]">{release.genres.join(", ") || "—"}</dd>
              </div>
              <div className="md:col-span-2">
                <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">Marketing notes</dt>
                <dd className="mt-1 text-[#cfc8c2]">{release.marketingNotes || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">Spotify</dt>
                <dd className="mt-1 break-all text-[#cfc8c2]">{release.spotifyUrl || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-[#8f8a86]">YouTube</dt>
                <dd className="mt-1 break-all text-[#cfc8c2]">{release.youtubeUrl || "—"}</dd>
              </div>
            </dl>
          </Panel>

          <Panel>
            <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Tracks</h2>
            {release.tracks.length === 0 ? (
              <EmptyState title="No tracks yet" detail="Add a track, then upload WAV or MP3 audio." />
            ) : (
              <ul className="space-y-3">
                {release.tracks.map((track) => (
                  <li key={track.id} className="rounded-xl border border-white/8 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm text-[#ece8e4]">
                          {track.position}. {track.title}
                        </p>
                        <p className="text-xs text-[#8f8a86]">{track.audioFilename || "No audio uploaded"}</p>
                      </div>
                      <Button type="button" variant="ghost" onClick={() => void removeTrack(track.id)} disabled={busy === track.id}>
                        Remove
                      </Button>
                    </div>
                    {track.audioAssetId ? (
                      <audio className="mt-3 w-full" controls src={`/api/agent/media/${track.audioAssetId}`} />
                    ) : null}
                    <div className="mt-3">
                      <Input
                        type="file"
                        accept=".wav,.mp3,audio/wav,audio/mpeg"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void upload("audio", file, track.id);
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={addTrack}>
              <Input
                placeholder="Track title"
                value={trackTitle}
                onChange={(e) => setTrackTitle(e.target.value)}
                required
              />
              <Button type="submit" disabled={busy === "track"}>
                Add track
              </Button>
            </form>
          </Panel>

          <UnavailableState
            title="Marketing materials"
            detail="Start a campaign or generate a strategy above. Drafts land in Campaigns / Content Studio / Approvals. Social publishing is not live yet."
          />
          <p className="text-sm text-[#9a958f]">
            Open <Link className="text-[#a894b0] hover:text-[#ece8e4]" href="/agent/campaigns">Campaigns</Link> for
            linked strategy drafts after a workflow callback writes them.
          </p>
        </div>
      </div>
    </div>
  );
}
