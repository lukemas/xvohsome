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
import type { PlaylistMatch, PlaylistSummary } from "@/lib/agent/phase3-types";
import type { ReleaseSummary } from "@/lib/agent/types";

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [matches, setMatches] = useState<PlaylistMatch[]>([]);
  const [releases, setReleases] = useState<ReleaseSummary[]>([]);
  const [releaseId, setReleaseId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    spotifyUrl: "",
    ownerUsername: "",
    description: "",
    genres: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = releaseId ? `?releaseId=${releaseId}` : "";
      const [playlistsRes, releasesRes] = await Promise.all([
        fetch(`/api/agent/playlists${query}`),
        fetch("/api/agent/releases"),
      ]);
      const playlistsBody = await playlistsRes.json();
      const releasesBody = await releasesRes.json();
      if (!playlistsRes.ok) throw new Error(playlistsBody.error || "Could not load playlists.");
      if (!releasesRes.ok) throw new Error(releasesBody.error || "Could not load releases.");
      setPlaylists(playlistsBody.playlists);
      setMatches(playlistsBody.matches);
      setReleases(releasesBody.releases);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load playlists.");
    } finally {
      setLoading(false);
    }
  }, [releaseId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function savePlaylist(event: React.FormEvent) {
    event.preventDefault();
    setBusy("save");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/agent/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          spotifyUrl: form.spotifyUrl,
          ownerUsername: form.ownerUsername,
          description: form.description,
          genres: form.genres
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
          discoverySource: "manual",
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not save playlist.");
      setForm({ name: "", spotifyUrl: "", ownerUsername: "", description: "", genres: "" });
      setNotice("Playlist saved. Discovery still needs Spotify credentials in n8n.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save playlist.");
    } finally {
      setBusy(null);
    }
  }

  async function triggerWorkflow(workflowKey: string) {
    setBusy(workflowKey);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/automation/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowKey,
          entityType: releaseId ? "release" : undefined,
          entityId: releaseId || undefined,
          input: { releaseId: releaseId || undefined, source: "playlists_page" },
        }),
      });
      const body = await res.json();
      setNotice(body.error || `${workflowKey}: ${body.execution?.status || "done"}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trigger failed.");
    } finally {
      setBusy(null);
    }
  }

  async function exportXlsx() {
    setBusy("export");
    setError(null);
    try {
      const query = releaseId ? `?releaseId=${releaseId}` : "";
      const res = await fetch(`/api/agent/playlists/export${query}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Export failed.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `xvohsome-playlist-database.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Exported real workspace rows to XLSX.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <LoadingState label="Loading playlists" />;
  if (error && playlists.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div>
      <PageHeader
        eyebrow="Phase 3"
        title="Playlist Discovery"
        description="Research Spotify playlists and score them against releases. Discovery runs in n8n with Spotify credentials. No invented contacts."
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => void exportXlsx()} disabled={busy === "export"}>
              {busy === "export" ? "Exporting…" : "Export XLSX"}
            </Button>
            <Button
              type="button"
              disabled={busy === "spotify_playlist_discovery"}
              onClick={() => void triggerWorkflow("spotify_playlist_discovery")}
            >
              {busy === "spotify_playlist_discovery" ? "Starting…" : "Run discovery"}
            </Button>
          </>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      <div className="mb-4">
        <UnavailableState
          title="Spotify credentials live in n8n"
          detail="Until N8N_WEBHOOK_* and Spotify app credentials are configured, discovery triggers return unavailable. Manual playlist rows and XLSX export still work."
        />
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <Field label="Score / discover for release">
            <Select value={releaseId} onChange={(e) => setReleaseId(e.target.value)}>
              <option value="">All releases</option>
              {releases.map((release) => (
                <option key={release.id} value={release.id}>
                  {release.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button
          type="button"
          variant="ghost"
          disabled={!releaseId || busy === "playlist_match_scoring"}
          onClick={() => void triggerWorkflow("playlist_match_scoring")}
        >
          Score matches
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy === "playlist_description_extraction"}
          onClick={() => void triggerWorkflow("playlist_description_extraction")}
        >
          Extract contacts
        </Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel>
          <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Add playlist manually</h2>
          <form className="space-y-3" onSubmit={savePlaylist}>
            <Field label="Name">
              <Input
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </Field>
            <Field label="Spotify URL">
              <Input
                value={form.spotifyUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, spotifyUrl: e.target.value }))}
              />
            </Field>
            <Field label="Owner username">
              <Input
                value={form.ownerUsername}
                onChange={(e) => setForm((prev) => ({ ...prev, ownerUsername: e.target.value }))}
              />
            </Field>
            <Field label="Genres" hint="Comma separated.">
              <Input
                value={form.genres}
                onChange={(e) => setForm((prev) => ({ ...prev, genres: e.target.value }))}
              />
            </Field>
            <Field label="Description">
              <Textarea
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </Field>
            <Button type="submit" disabled={busy === "save"}>
              {busy === "save" ? "Saving…" : "Save playlist"}
            </Button>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Playlists ({playlists.length})</h2>
            {playlists.length === 0 ? (
              <EmptyState
                title="No playlists yet"
                detail="Add one manually or run discovery after n8n + Spotify are configured."
              />
            ) : (
              <ul className="space-y-2">
                {playlists.map((playlist) => (
                  <li key={playlist.id} className="rounded-xl border border-white/8 px-3 py-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm text-[#ece8e4]">{playlist.name}</p>
                        <p className="mt-1 text-xs text-[#8f8a86]">
                          {playlist.ownerUsername || "Unknown owner"} · {playlist.followers ?? "?"} followers ·{" "}
                          {playlist.matchCount} matches · {playlist.contactCount} contacts
                        </p>
                        {playlist.spotifyUrl ? (
                          <a
                            href={playlist.spotifyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block text-xs text-[#a894b0] hover:text-[#ece8e4]"
                          >
                            Open on Spotify
                          </a>
                        ) : null}
                      </div>
                      <StatusPill>{playlist.discoverySource || "manual"}</StatusPill>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <h2 className="mb-3 text-sm font-medium text-[#ece8e4]">Match scores</h2>
            {matches.length === 0 ? (
              <EmptyState
                title="No scores yet"
                detail="Run playlist_match_scoring for a release, or wait for n8n callbacks with match payloads."
              />
            ) : (
              <ul className="space-y-2">
                {matches.map((match) => (
                  <li key={match.id} className="rounded-xl border border-white/8 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm text-[#ece8e4]">{match.playlistName}</p>
                        <p className="text-xs text-[#8f8a86]">{match.releaseTitle}</p>
                      </div>
                      <StatusPill>{match.effectiveScore.toFixed(1)}</StatusPill>
                    </div>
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
