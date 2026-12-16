export type VerificationStatus = "unverified" | "verified" | "rejected" | "unavailable";
export type ContactType = "email" | "instagram" | "website" | "form" | "other";
export type OutreachStatus =
  | "new"
  | "contact_found"
  | "ready_for_pitching"
  | "draft_prepared"
  | "approved"
  | "sent"
  | "replied"
  | "accepted"
  | "rejected"
  | "follow_up_required"
  | "no_contact_found"
  | "cancelled";
export type OutreachCampaignStatus = "draft" | "active" | "paused" | "complete" | "archived";

export type PlaylistSummary = {
  id: string;
  name: string;
  spotifyId: string | null;
  spotifyUrl: string;
  description: string;
  ownerUsername: string;
  ownerProfileUrl: string;
  followers: number | null;
  trackCount: number | null;
  genres: string[];
  discoverySource: string;
  lastCheckedAt: string | null;
  matchCount: number;
  contactCount: number;
  updatedAt: string;
  createdAt: string;
};

export type PlaylistMatch = {
  id: string;
  playlistId: string;
  releaseId: string;
  playlistName: string;
  releaseTitle: string;
  score: number;
  manualAdjustment: number;
  effectiveScore: number;
  scoreBreakdown: Record<string, unknown>;
  notes: string;
  updatedAt: string;
};

export type CuratorSummary = {
  id: string;
  name: string;
  spotifyUsername: string;
  profileUrl: string;
  website: string;
  instagram: string;
  country: string;
  specialization: string;
  contactCount: number;
  updatedAt: string;
};

export type CuratorContact = {
  id: string;
  curatorId: string;
  curatorName: string;
  playlistId: string | null;
  contactType: ContactType;
  value: string;
  sourceUrl: string;
  discoveryMethod: string;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null;
  notes: string;
  updatedAt: string;
};

export type OutreachCampaign = {
  id: string;
  releaseId: string | null;
  releaseTitle: string | null;
  title: string;
  status: OutreachCampaignStatus;
  notes: string;
  messageCount: number;
  updatedAt: string;
  createdAt: string;
};

export type OutreachMessage = {
  id: string;
  outreachCampaignId: string | null;
  releaseId: string | null;
  playlistId: string | null;
  curatorId: string | null;
  contactId: string | null;
  playlistName: string | null;
  curatorName: string | null;
  contactValue: string | null;
  status: OutreachStatus;
  subject: string;
  body: string;
  submissionInstructions: string;
  notes: string;
  lastContactAt: string | null;
  updatedAt: string;
  createdAt: string;
};
