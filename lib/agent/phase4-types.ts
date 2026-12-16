export type SocialPlatform = "instagram" | "tiktok" | "youtube" | "facebook";
export type SocialAccountStatus = "disconnected" | "pending" | "connected" | "error" | "revoked";
export type ScheduledPostStatus =
  | "draft"
  | "scheduled"
  | "publishing"
  | "published"
  | "failed"
  | "cancelled"
  | "paused";
export type PublicationStatus = "published" | "failed" | "deleted";
export type QueueStatus =
  | "pending_approval"
  | "approved"
  | "queued"
  | "publishing"
  | "published"
  | "failed"
  | "cancelled";

export type SocialAccount = {
  id: string;
  platform: SocialPlatform;
  accountName: string;
  externalAccountId: string;
  profileUrl: string;
  status: SocialAccountStatus;
  scopes: string[];
  lastSyncedAt: string | null;
  lastError: string;
  hasToken: boolean;
  updatedAt: string;
  createdAt: string;
};

export type ScheduledPost = {
  id: string;
  socialAccountId: string | null;
  contentItemId: string | null;
  publicationQueueId: string | null;
  platform: string;
  title: string;
  caption: string;
  status: ScheduledPostStatus;
  scheduledFor: string | null;
  publishedAt: string | null;
  externalPostId: string;
  externalUrl: string;
  errorMessage: string;
  updatedAt: string;
  createdAt: string;
};

export type Publication = {
  id: string;
  socialAccountId: string | null;
  scheduledPostId: string | null;
  contentItemId: string | null;
  platform: string;
  status: PublicationStatus;
  externalPostId: string;
  externalUrl: string;
  publishedAt: string;
  metrics: Record<string, unknown>;
  errorMessage: string;
};

export type PublicationQueueItem = {
  id: string;
  platform: string;
  status: QueueStatus;
  entityType: string | null;
  entityId: string | null;
  scheduledFor: string | null;
  errorMessage: string;
  payload: Record<string, unknown>;
  updatedAt: string;
  createdAt: string;
};

export type AnalyticsSnapshot = {
  id: string;
  platform: string;
  periodStart: string;
  periodEnd: string;
  metrics: Record<string, unknown>;
  source: string;
  notes: string;
  createdAt: string;
};
