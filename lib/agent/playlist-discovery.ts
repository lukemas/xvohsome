import { getProfile, getRelease } from "./queries";
import {
  upsertCurator,
  upsertCuratorContact,
  upsertPlaylist,
  upsertPlaylistMatch,
} from "./phase3";
import { extractContactsFromDescription, searchSpotifyPlaylists, spotifyConfigured } from "./spotify";

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values.map((v) => v.trim()).filter(Boolean)) {
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

function scorePlaylistAgainstRelease(input: {
  playlistName: string;
  playlistDescription: string;
  playlistGenres: string[];
  releaseGenres: string[];
  releaseMood: string;
  releaseTitle: string;
}): { score: number; breakdown: Record<string, unknown> } {
  const releaseGenres = input.releaseGenres.map((g) => g.toLowerCase());
  const playlistGenres = input.playlistGenres.map((g) => g.toLowerCase());
  const haystack = `${input.playlistName} ${input.playlistDescription}`.toLowerCase();

  let genreHits = 0;
  for (const genre of releaseGenres) {
    if (playlistGenres.includes(genre) || haystack.includes(genre)) genreHits += 1;
  }
  const genreScore = releaseGenres.length
    ? Math.round((genreHits / releaseGenres.length) * 55)
    : 15;

  const mood = input.releaseMood.trim().toLowerCase();
  const moodScore = mood && haystack.includes(mood) ? 15 : 0;

  const titleWords = input.releaseTitle
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter((w) => w.length > 3);
  let titleHits = 0;
  for (const word of titleWords.slice(0, 4)) {
    if (haystack.includes(word)) titleHits += 1;
  }
  const titleScore = titleWords.length ? Math.min(15, titleHits * 5) : 0;

  const followerBoost = 0; // followers already stored; avoid inventing quality from missing data
  const score = Math.max(0, Math.min(100, genreScore + moodScore + titleScore + followerBoost));
  return {
    score,
    breakdown: {
      genreHits,
      genreScore,
      moodScore,
      titleScore,
      method: "local_keyword_overlap",
    },
  };
}

export async function runLocalPlaylistDiscovery(input: {
  workspaceId: string;
  releaseId?: string | null;
  query?: string | null;
  extractContacts?: boolean;
  scoreMatches?: boolean;
}): Promise<{
  playlistIds: string[];
  matchIds: string[];
  contactIds: string[];
  queries: string[];
  found: number;
}> {
  if (!spotifyConfigured()) {
    throw new Error(
      "Spotify is not configured. Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET, or configure n8n discovery.",
    );
  }

  const profile = await getProfile(input.workspaceId);
  const release = input.releaseId ? await getRelease(input.workspaceId, input.releaseId) : null;

  const genres = unique([
    ...(release?.genres ?? []),
    ...(profile?.genres ?? []),
  ]).slice(0, 8);

  const queries = unique([
    input.query || "",
    ...genres.map((genre) => `${genre} playlist`),
    ...genres.map((genre) => `genre:${genre}`),
    profile?.artistName ? `${profile.artistName} music` : "",
    release?.title ? `${release.title} ${genres[0] || "music"}` : "",
    release?.mood ? `${release.mood} ${genres[0] || "electronic"} playlist` : "",
  ]).slice(0, 6);

  if (queries.length === 0) {
    throw new Error("Add artist genres or pick a release before running discovery.");
  }

  const hits = await searchSpotifyPlaylists({
    queries,
    genres,
    limitPerQuery: 10,
    maxResults: 30,
  });

  const playlistIds: string[] = [];
  const matchIds: string[] = [];
  const contactIds: string[] = [];

  for (const hit of hits) {
    const playlistId = await upsertPlaylist({
      workspaceId: input.workspaceId,
      name: hit.name,
      spotifyId: hit.spotifyId,
      spotifyUrl: hit.spotifyUrl,
      description: hit.description,
      ownerUsername: hit.ownerUsername,
      ownerProfileUrl: hit.ownerProfileUrl,
      followers: hit.followers,
      trackCount: hit.trackCount,
      genres: hit.genres.length ? hit.genres : genres.slice(0, 3),
      discoverySource: "spotify_search",
      lastCheckedAt: new Date().toISOString(),
    });
    playlistIds.push(playlistId);

    if (hit.ownerUsername) {
      const curatorId = await upsertCurator({
        workspaceId: input.workspaceId,
        name: hit.ownerUsername,
        spotifyUsername: hit.ownerUsername,
        profileUrl: hit.ownerProfileUrl,
      });

      if (input.extractContacts !== false) {
        const extracted = extractContactsFromDescription(hit.description);
        for (const contact of extracted) {
          const contactId = await upsertCuratorContact({
            workspaceId: input.workspaceId,
            curatorId,
            playlistId,
            contactType: contact.contactType,
            value: contact.value,
            sourceUrl: hit.spotifyUrl,
            discoveryMethod: "spotify_playlist_description",
            verificationStatus: "unverified",
            rawExcerpt: contact.excerpt,
            sourceType: "spotify_playlist_description",
            notes: "Extracted from public Spotify playlist description. Unverified.",
          });
          if (contactId) contactIds.push(contactId);
        }
      }
    }

    if (input.scoreMatches !== false && release) {
      const scored = scorePlaylistAgainstRelease({
        playlistName: hit.name,
        playlistDescription: hit.description,
        playlistGenres: hit.genres,
        releaseGenres: release.genres,
        releaseMood: release.mood || "",
        releaseTitle: release.title,
      });
      const matchId = await upsertPlaylistMatch({
        workspaceId: input.workspaceId,
        playlistId,
        releaseId: release.id,
        score: scored.score,
        scoreBreakdown: scored.breakdown,
      });
      matchIds.push(matchId);
    }
  }

  return {
    playlistIds,
    matchIds,
    contactIds,
    queries,
    found: hits.length,
  };
}
