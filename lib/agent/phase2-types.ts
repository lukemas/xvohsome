export type CampaignStatus = "draft" | "planning" | "active" | "paused" | "complete" | "archived";
export type ApprovalStatus = "none" | "pending" | "approved" | "rejected";
export type CampaignTaskStatus = "todo" | "doing" | "done" | "cancelled";
export type ContentPlatform = "instagram" | "tiktok" | "youtube" | "facebook" | "other";
export type ContentType = "post" | "reel" | "story" | "short" | "video" | "carousel" | "other";
export type ContentStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "scheduled"
  | "published"
  | "archived";
export type BrainCategory =
  | "biography"
  | "identity"
  | "genre"
  | "release"
  | "track"
  | "visual"
  | "brand"
  | "communication"
  | "campaign"
  | "content_example"
  | "other";

export type CampaignSummary = {
  id: string;
  releaseId: string | null;
  releaseTitle: string | null;
  title: string;
  objective: string;
  status: CampaignStatus;
  approvalStatus: ApprovalStatus;
  strategySummary: string;
  audience: string;
  postingFrequency: string;
  taskCount: number;
  contentCount: number;
  updatedAt: string;
  createdAt: string;
};

export type CampaignTask = {
  id: string;
  campaignId: string;
  title: string;
  description: string;
  status: CampaignTaskStatus;
  dueAt: string | null;
  sortOrder: number;
};

export type CampaignDetail = CampaignSummary & {
  channels: unknown[];
  timeline: unknown[];
  contentIdeas: unknown[];
  experiments: unknown[];
  notes: string;
  sourceExecutionId: string | null;
  startedAt: string | null;
  endsAt: string | null;
  tasks: CampaignTask[];
};

export type ContentItem = {
  id: string;
  campaignId: string | null;
  releaseId: string | null;
  platform: ContentPlatform;
  contentType: ContentType;
  title: string;
  caption: string;
  description: string;
  hashtags: string[];
  videoConcept: string;
  visualDirection: string;
  cta: string;
  suggestedAudioNote: string;
  recommendedPublishAt: string | null;
  status: ContentStatus;
  sourceExecutionId: string | null;
  payload: Record<string, unknown>;
  updatedAt: string;
  createdAt: string;
};

export type ApprovalRequest = {
  id: string;
  entityType: string;
  entityId: string | null;
  title: string;
  summary: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  requestedByExecutionId: string | null;
  decidedByUserId: string | null;
  decidedAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type BrainEntry = {
  id: string;
  category: BrainCategory;
  title: string;
  body: string;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  tags: string[];
  updatedAt: string;
  createdAt: string;
};
