export type ArtistProfile = {
  id: string;
  workspaceId: string;
  artistName: string;
  genres: string[];
  aesthetics: string[];
  influences: string[];
  visualIdentity: string;
  communicationStyle: string;
  biography: string;
  brandGuidelines: string;
  updatedAt: string;
};

export type ReleaseSummary = {
  id: string;
  title: string;
  releaseType: string;
  artistName: string;
  releaseDate: string | null;
  genres: string[];
  bpm: number | null;
  mood: string;
  campaignStatus: string;
  artworkAssetId: string | null;
  trackCount: number;
  updatedAt: string;
};

export type Track = {
  id: string;
  releaseId: string;
  position: number;
  title: string;
  bpm: number | null;
  mood: string;
  durationSeconds: number | null;
  notes: string;
  audioAssetId: string | null;
  audioFilename: string | null;
};

export type ReleaseDetail = ReleaseSummary & {
  description: string;
  marketingNotes: string;
  spotifyUrl: string;
  youtubeUrl: string;
  streamingLinks: Record<string, string>;
  artworkFilename: string | null;
  tracks: Track[];
  createdAt: string;
};

export type ActivityItem = {
  id: string;
  eventType: string;
  summary: string;
  entityType: string | null;
  entityId: string | null;
  createdAt: string;
};
