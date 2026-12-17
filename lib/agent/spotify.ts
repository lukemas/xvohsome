/**
 * Spotify Web API helpers for playlist discovery.
 * Prefer n8n when configured; this path runs when SPOTIFY_CLIENT_ID/SECRET are set on the app.
 */

export type SpotifyPlaylistHit = {
  spotifyId: string;
  name: string;
  spotifyUrl: string;
  description: string;
  ownerUsername: string;
  ownerProfileUrl: string;
  followers: number | null;
  trackCount: number | null;
  genres: string[];
};

type TokenCache = { accessToken: string; expiresAt: number };
let tokenCache: TokenCache | null = null;

export function spotifyConfigured(): boolean {
  return Boolean(
    process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim(),
  );
}

export function spotifyStatus(): "configured" | "unavailable" {
  return spotifyConfigured() ? "configured" : "unavailable";
}

async function getAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) {
    return tokenCache.accessToken;
  }
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) {
    throw new Error("SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are required.");
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!response.ok || !body.access_token) {
    throw new Error(
      body.error_description || body.error || `Spotify token request failed (${response.status}).`,
    );
  }
  tokenCache = {
    accessToken: body.access_token,
    expiresAt: Date.now() + Math.max(60, Number(body.expires_in ?? 3600) - 60) * 1000,
  };
  return body.access_token;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function mapPlaylist(raw: unknown, queryGenres: string[]): SpotifyPlaylistHit | null {
  const item = asRecord(raw);
  if (!item) return null;
  const id = typeof item.id === "string" ? item.id : "";
  const name = typeof item.name === "string" ? item.name : "";
  if (!id || !name) return null;
  const owner = asRecord(item.owner);
  const ownerUsername =
    (owner && typeof owner.id === "string" && owner.id) ||
    (owner && typeof owner.display_name === "string" && owner.display_name) ||
    "";
  const external = asRecord(item.external_urls);
  const spotifyUrl =
    (external && typeof external.spotify === "string" && external.spotify) ||
    `https://open.spotify.com/playlist/${id}`;
  const ownerExternal = owner ? asRecord(owner.external_urls) : null;
  const ownerProfileUrl =
    (ownerExternal && typeof ownerExternal.spotify === "string" && ownerExternal.spotify) ||
    (ownerUsername ? `https://open.spotify.com/user/${encodeURIComponent(ownerUsername)}` : "");
  const followersObj = asRecord(item.followers);
  const followers =
    followersObj && typeof followersObj.total === "number" ? followersObj.total : null;
  const tracks = asRecord(item.tracks);
  const trackCount = tracks && typeof tracks.total === "number" ? tracks.total : null;
  const description = typeof item.description === "string" ? item.description : "";
  const haystack = `${name} ${description}`.toLowerCase();
  const genres = queryGenres.filter((genre) => haystack.includes(genre.toLowerCase()));

  return {
    spotifyId: id,
    name,
    spotifyUrl,
    description: description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    ownerUsername,
    ownerProfileUrl,
    followers,
    trackCount,
    genres,
  };
}

export async function searchSpotifyPlaylists(input: {
  queries: string[];
  genres?: string[];
  limitPerQuery?: number;
  maxResults?: number;
}): Promise<SpotifyPlaylistHit[]> {
  const token = await getAccessToken();
  const limit = Math.min(20, Math.max(1, input.limitPerQuery ?? 10));
  const maxResults = Math.min(50, Math.max(1, input.maxResults ?? 30));
  const genres = (input.genres ?? []).map((g) => g.trim()).filter(Boolean);
  const seen = new Set<string>();
  const hits: SpotifyPlaylistHit[] = [];

  for (const query of input.queries.map((q) => q.trim()).filter(Boolean).slice(0, 6)) {
    const url = new URL("https://api.spotify.com/v1/search");
    url.searchParams.set("q", query);
    url.searchParams.set("type", "playlist");
    url.searchParams.set("limit", String(limit));
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = (await response.json().catch(() => ({}))) as {
      playlists?: { items?: unknown[] };
      error?: { message?: string };
    };
    if (!response.ok) {
      throw new Error(body.error?.message || `Spotify search failed (${response.status}).`);
    }
    for (const raw of body.playlists?.items ?? []) {
      const mapped = mapPlaylist(raw, genres);
      if (!mapped || seen.has(mapped.spotifyId)) continue;
      seen.add(mapped.spotifyId);
      hits.push(mapped);
      if (hits.length >= maxResults) return hits;
    }
  }

  return hits;
}

/** Extract contact-like values from a public playlist description. Never marks verified. */
export function extractContactsFromDescription(description: string): Array<{
  contactType: "email" | "website" | "instagram" | "other";
  value: string;
  excerpt: string;
}> {
  const text = description || "";
  const found: Array<{ contactType: "email" | "website" | "instagram" | "other"; value: string; excerpt: string }> =
    [];
  const seen = new Set<string>();

  const push = (
    contactType: "email" | "website" | "instagram" | "other",
    value: string,
    excerpt: string,
  ) => {
    const key = `${contactType}:${value.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ contactType, value, excerpt: excerpt.slice(0, 280) });
  };

  for (const match of text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) {
    push("email", match[0], match[0]);
  }
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    const url = match[0].replace(/[).,;]+$/, "");
    if (/instagram\.com/i.test(url)) push("instagram", url, url);
    else push("website", url, url);
  }
  for (const match of text.matchAll(/(?:^|\s)@([A-Za-z0-9._]{2,30})\b/g)) {
    push("instagram", `@${match[1]}`, match[0].trim());
  }

  return found.slice(0, 20);
}
