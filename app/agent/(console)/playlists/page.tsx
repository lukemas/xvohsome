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

type DiscoveryStatus = {
  spotify: string;
  discoveryReady: boolean;
  note: string;
};

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [matches, setMatches] = useState<PlaylistMatch[]>([]);
  const [releases, setReleases] = useState<ReleaseSummary[]>([]);
  const [discovery, setDiscovery] = useState<DiscoveryStatus | null>(null);
  const [releaseId, setReleaseId] = useState("");
  const [query, setQuery] = useState("");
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
      const listQuery = releaseId ? `?releaseId=${releaseId}` : "";
      const [playlistsRes, releasesRes, discoverRes] = await Promise.all([
        fetch(`/api/agent/playlists${listQuery}`),
        fetch("/api/agent/releases"),
        fetch("/api/agent/playlists/discover"),
      ]);
      const playlistsBody = await playlistsRes.json();
      const releasesBody = await releasesRes.json();
      const discoverBody = await discoverRes.json();
      if (!playlistsRes.ok) throw new Error(playlistsBody.error || "Could not load playlists.");
      if (!releasesRes.ok) throw new Error(releasesBody.error || "Could not load releases.");
      setPlaylists(playlistsBody.playlists);
      setMatches(playlistsBody.matches);
      setReleases(releasesBody.releases);
      if (discoverRes.ok) {
        setDiscovery({
          spotify: discoverBody.spotify,
          discoveryReady: Boolean(discoverBody.discoveryReady),
          note: discoverBody.note || "",
        });
      }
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
      setNotice("Playlist saved.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save playlist.");
    } finally {
      setBusy(null);
    }
  }

  async function runDiscovery() {
    setBusy("discover");
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/agent/playlists/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          releaseId: releaseId || undefined,
          query: query || undefined,
          extractContacts: true,
          scoreMatches: Boolean(releaseId),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || "Discovery failed.");
        if (body.spotify) {
          setDiscovery({
            spotify: body.spotify,
            discoveryReady: false,
            note: body.error || "",
          });
        }
        return;
      }
      if (body.mode === "spotify_local") {
        setPlaylists(body.playlists);
        setMatches(body.matches);
        setNotice(
          `Found ${body.found} playlist(s). Saved ${body.playlistIds?.length ?? 0}, scored ${body.matchIds?.length ?? 0}, contacts ${body.contactIds?.length ?? 0} (unverified).`,
        );
      } else if (body.mode === "n8n") {
        setNotice(`n8n discovery ${body.execution?.status}. Refresh after the callback lands.`);
      } else {
        setNotice(body.note || "Discovery finished.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Discovery failed.");
    } finally {
      setBusy(null);
    }
  }

  async function exportXlsx() {
    setBusy("export");
    setError(null);
    try {
      const listQuery = releaseId ? `?releaseId=${releaseId}` : "";
      const res = await fetch(`/api/agent/playlists/export${listQuery}`);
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

  const ready = Boolean(discovery?.discoveryReady);

  return (
    <div>
      <PageHeader
        eyebrow="Phase 3"
        title="Playlist Discovery"
        description="Search Spotify for playlists that fit your artist profile and release. Contacts from descriptions stay unverified; nothing is invented."
        actions={
          <>
            <Button type="button" variant="ghost" onClick={() => void exportXlsx()} disabled={busy === "export"}>
              {busy === "export" ? "Exporting…" : "Export XLSX"}
            </Button>
            <Button type="button" disabled={busy === "discover" || !ready} onClick={() => void runDiscovery()}>
              {busy === "discover" ? "Discovering…" : "Run discovery"}
            </Button>
          </>
        }
      />

      {notice ? <p className="mb-4 text-sm text-[#cfc6d4]">{notice}</p> : null}
      {error ? <p className="mb-4 text-sm text-[#e2c4c8]">{error}</p> : null}

      {!ready ? (
        <div className="mb-4">
          <UnavailableState
            title="Spotify credentials required"
            detail="Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET from the Spotify Developer Dashboard (Client Credentials). Or configure n8n with Spotify. Manual rows and XLSX export still work."
          />
        </div>
      ) : (
        <p className="mb-4 rounded-xl border border-[#a894b0]/30 bg-[#8d7a98]/10 px-3 py-2 text-sm text-[#d8d0dc]">
          {discovery?.note || "Discovery ready."} Spotify: {discovery?.spotify}.
        </p>
      )}

      <div className="mb-4 grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <Field label="Score / discover for release">
          <Select value={releaseId} onChange={(e) => setReleaseId(e.target.value)}>
            <option value="">All releases / profile genres</option>
            {releases.map((release) => (
              <option key={release.id} value={release.id}>
                {release.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Optional search query">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. dark techno playlist"
          />
        </Field>
        <Button type="button" disabled={busy === "discover" || !ready} onClick={() => void runDiscovery()}>
          {busy === "discover" ? "Working…" : "Discover"}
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
                detail="Run discovery with Spotify credentials, or add one manually."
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
                detail="Pick a release and run discovery to score playlist fit from genre/mood overlap."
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
