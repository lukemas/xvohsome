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
