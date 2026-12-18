import { z } from "zod";

export const emailSchema = z.string().trim().email().max(200);
export const passwordSchema = z.string().min(8).max(200);

export const setupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const recoverSchema = z.object({
  password: passwordSchema,
});

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === "" || /^https?:\/\//i.test(value), "Use an http(s) URL.");

export const profileSchema = z.object({
  artistName: z.string().trim().min(1).max(120),
  genres: z.array(z.string().trim().min(1).max(80)).max(30),
  aesthetics: z.array(z.string().trim().min(1).max(80)).max(30),
  influences: z.array(z.string().trim().min(1).max(120)).max(30),
  visualIdentity: z.string().max(4000),
  communicationStyle: z.string().max(4000),
  biography: z.string().max(8000),
  brandGuidelines: z.string().max(8000),
});

export const releaseTypes = ["single", "ep", "lp", "compilation"] as const;
export const campaignStatuses = ["draft", "planning", "active", "paused", "complete"] as const;

export const releaseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  releaseType: z.enum(releaseTypes),
  artistName: z.string().trim().min(1).max(120),
  releaseDate: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Use YYYY-MM-DD.")
    .nullable()
    .optional(),
  genres: z.array(z.string().trim().min(1).max(80)).max(30),
  bpm: z.number().int().min(1).max(300).nullable().optional(),
  mood: z.string().max(500),
  description: z.string().max(8000),
  marketingNotes: z.string().max(8000),
  campaignStatus: z.enum(campaignStatuses),
  spotifyUrl: optionalUrl,
  youtubeUrl: optionalUrl,
  streamingLinks: z.record(z.string(), optionalUrl).optional(),
});

export const trackSchema = z.object({
  title: z.string().trim().min(1).max(200),
  bpm: z.number().int().min(1).max(300).nullable().optional(),
  mood: z.string().max(500).optional(),
  durationSeconds: z.number().int().min(0).max(60 * 60 * 3).nullable().optional(),
  notes: z.string().max(4000).optional(),
});

export const campaignStatusesPhase2 = [
  "draft",
  "planning",
  "active",
  "paused",
  "complete",
  "archived",
] as const;

export const campaignSchema = z.object({
  title: z.string().trim().min(1).max(200),
  objective: z.string().max(4000).optional(),
  releaseId: z.string().uuid().nullable().optional(),
  status: z.enum(campaignStatusesPhase2).optional(),
  notes: z.string().max(8000).optional(),
});

export const campaignUpdateSchema = campaignSchema.partial().extend({
  strategySummary: z.string().max(16000).optional(),
  audience: z.string().max(8000).optional(),
  postingFrequency: z.string().max(500).optional(),
  channels: z.array(z.unknown()).max(40).optional(),
  timeline: z.array(z.unknown()).max(80).optional(),
  contentIdeas: z.array(z.unknown()).max(80).optional(),
  experiments: z.array(z.unknown()).max(40).optional(),
});

export const contentPlatforms = ["instagram", "tiktok", "youtube", "facebook", "other"] as const;
export const contentTypes = ["post", "reel", "story", "short", "video", "carousel", "other"] as const;
export const contentStatuses = [
  "draft",
  "pending_approval",
  "approved",
  "rejected",
  "scheduled",
  "published",
  "archived",
] as const;

export const contentItemSchema = z.object({
  campaignId: z.string().uuid().nullable().optional(),
  releaseId: z.string().uuid().nullable().optional(),
  platform: z.enum(contentPlatforms),
  contentType: z.enum(contentTypes),
  title: z.string().max(200).optional(),
  caption: z.string().max(8000).optional(),
  description: z.string().max(8000).optional(),
  hashtags: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
  videoConcept: z.string().max(8000).optional(),
  visualDirection: z.string().max(8000).optional(),
  cta: z.string().max(1000).optional(),
  suggestedAudioNote: z.string().max(2000).optional(),
  recommendedPublishAt: z
    .string()
    .trim()
    .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), "Use an ISO date-time.")
    .nullable()
    .optional(),
  status: z.enum(contentStatuses).optional(),
});

export const contentUpdateSchema = contentItemSchema.partial();

export const approvalDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  notes: z.string().max(4000).optional(),
  triggerNext: z.boolean().optional(),
});

export const brainCategories = [
  "biography",
  "identity",
  "genre",
  "release",
  "track",
  "visual",
  "brand",
  "communication",
  "campaign",
  "content_example",
  "other",
] as const;

export const brainEntrySchema = z.object({
  category: z.enum(brainCategories),
  title: z.string().trim().min(1).max(200),
  body: z.string().max(16000).optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
});

export const brainUpdateSchema = brainEntrySchema.partial();

export const playlistSchema = z.object({
  name: z.string().trim().min(1).max(300),
  spotifyId: z.string().trim().max(120).nullable().optional(),
  spotifyUrl: optionalUrl.optional(),
  description: z.string().max(16000).optional(),
  ownerUsername: z.string().max(200).optional(),
  ownerProfileUrl: optionalUrl.optional(),
  followers: z.number().int().min(0).nullable().optional(),
  trackCount: z.number().int().min(0).nullable().optional(),
  genres: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  discoverySource: z.string().max(200).optional(),
  notes: z.string().max(8000).optional(),
});

export const contactTypes = ["email", "instagram", "website", "form", "other"] as const;
export const verificationStatuses = ["unverified", "verified", "rejected", "unavailable"] as const;

export const curatorContactSchema = z.object({
  curatorId: z.string().uuid(),
  playlistId: z.string().uuid().nullable().optional(),
  contactType: z.enum(contactTypes),
  value: z.string().trim().min(1).max(500),
  sourceUrl: optionalUrl.optional(),
  discoveryMethod: z.string().max(200).optional(),
  verificationStatus: z.enum(verificationStatuses).optional(),
  notes: z.string().max(4000).optional(),
  rawExcerpt: z.string().max(8000).optional(),
});

export const curatorSchema = z.object({
  name: z.string().trim().max(200).optional(),
  spotifyUsername: z.string().trim().max(200).optional(),
  profileUrl: optionalUrl.optional(),
  website: optionalUrl.optional(),
  instagram: z.string().max(200).optional(),
  country: z.string().max(120).optional(),
  specialization: z.string().max(500).optional(),
  notes: z.string().max(8000).optional(),
});

export const matchAdjustmentSchema = z.object({
  manualAdjustment: z.number().min(-100).max(100),
  notes: z.string().max(4000).optional(),
});

export const outreachCampaignSchema = z.object({
  title: z.string().trim().min(1).max(200),
  releaseId: z.string().uuid().nullable().optional(),
  notes: z.string().max(8000).optional(),
});

export const outreachStatuses = [
  "new",
  "contact_found",
  "ready_for_pitching",
  "draft_prepared",
  "approved",
  "sent",
  "replied",
  "accepted",
  "rejected",
  "follow_up_required",
  "no_contact_found",
  "cancelled",
] as const;

export const outreachMessageUpdateSchema = z.object({
  status: z.enum(outreachStatuses).optional(),
  subject: z.string().max(500).optional(),
  body: z.string().max(16000).optional(),
  submissionInstructions: z.string().max(8000).optional(),
  notes: z.string().max(8000).optional(),
});

export const socialPlatforms = ["instagram", "tiktok", "youtube", "facebook"] as const;
export const socialAccountStatuses = [
  "disconnected",
  "pending",
  "connected",
  "error",
  "revoked",
] as const;

export const socialAccountSchema = z.object({
  platform: z.enum(socialPlatforms),
  accountName: z.string().trim().max(200).optional(),
  externalAccountId: z.string().trim().max(200).optional(),
  profileUrl: optionalUrl.optional(),
  // Clients cannot self-declare connected without going through n8n/callback evidence.
  status: z.enum(["disconnected", "pending", "error", "revoked"]).optional(),
});

const optionalDateTime = z
  .string()
  .trim()
  .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), "Use an ISO date-time.")
  .nullable()
  .optional();

export const schedulePostSchema = z.object({
  platform: z.enum(["instagram", "tiktok", "youtube", "facebook", "other"]),
  socialAccountId: z.string().uuid().nullable().optional(),
  contentItemId: z.string().uuid().nullable().optional(),
  title: z.string().max(300).optional(),
  caption: z.string().max(8000).optional(),
  scheduledFor: optionalDateTime,
  status: z.enum(["draft", "scheduled", "paused", "cancelled"]).optional(),
});

export const publishQueueSchema = z.object({
  platform: z.enum(socialPlatforms),
  contentItemId: z.string().uuid(),
  socialAccountId: z.string().uuid().optional(),
  scheduledFor: optionalDateTime,
  triggerNow: z.boolean().optional(),
});

export const plannerGenerateSchema = z.object({
  trackTitle: z.string().trim().min(1).max(200),
  releaseId: z.string().uuid().optional(),
  releaseTitle: z.string().trim().min(1).max(200).optional(),
  mood: z.string().trim().max(200).optional(),
  createRelease: z.boolean().optional(),
});

export const plannerScheduleItemSchema = z.object({
  contentItemId: z.string().uuid(),
  title: z.string().max(300).optional(),
  caption: z.string().max(8000).optional(),
  hashtags: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
  videoConcept: z.string().max(8000).optional(),
  visualDirection: z.string().max(8000).optional(),
  cta: z.string().max(1000).optional(),
  scheduledFor: optionalDateTime,
  submitForApproval: z.boolean().optional(),
});

export const plannerScheduleSchema = z.object({
  items: z.array(plannerScheduleItemSchema).min(1).max(12),
});

export function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function zodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join(" ");
}
