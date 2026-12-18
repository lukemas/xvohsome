import { XVOHSOME_PROFILE } from "./seed";

export type PlannerPlatformPack = {
  platform: "instagram" | "tiktok" | "youtube";
  contentType: "reel" | "short" | "video";
  title: string;
  caption: string;
  hashtags: string[];
  videoConcept: string;
  visualDirection: string;
  cta: string;
  suggestedAudioNote: string;
};

export type CoverConcept = {
  title: string;
  prompt: string;
  notes: string;
  styleHints: string[];
};

function slugTags(values: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const tag = value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 40);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

/** Local draft pack when n8n / generative video is unavailable. Never invents published posts. */
export function buildSocialPlannerDrafts(input: {
  trackTitle: string;
  artistName?: string;
  genres?: string[];
  mood?: string;
  aesthetics?: string[];
  visualIdentity?: string;
  communicationStyle?: string;
}): { cover: CoverConcept; platforms: PlannerPlatformPack[] } {
  const artist = (input.artistName || XVOHSOME_PROFILE.artistName).trim() || "xvohsome";
  const track = input.trackTitle.trim() || "untitled";
  const genres = (input.genres?.length ? input.genres : [...XVOHSOME_PROFILE.genres]).slice(0, 5);
  const aesthetics = (input.aesthetics?.length ? input.aesthetics : [...XVOHSOME_PROFILE.aesthetics]).slice(
    0,
    5,
  );
  const mood = (input.mood || aesthetics[0] || "atmospheric").trim();
  const visual =
    input.visualIdentity?.trim() ||
    XVOHSOME_PROFILE.visualIdentity;
  const voice =
    input.communicationStyle?.trim() ||
    XVOHSOME_PROFILE.communicationStyle;

  const genreLine = genres.slice(0, 3).join(" / ");
  const hashtags = slugTags([
    artist,
    track,
    ...genres,
    ...aesthetics.slice(0, 3),
    "electronic",
    "underground",
    "newmusic",
  ]).slice(0, 12);

  const cover: CoverConcept = {
    title: `${track} — cover direction`,
    prompt: `Album-style square cover for electronic track "${track}" by ${artist}. Mood: ${mood}. Visual language: ${visual}. No logos, no busy text, quiet and atmospheric.`,
    notes:
      "Cover generation needs an image model (n8n / OpenAI / similar). Until then, upload artwork on the release or paste this prompt into your image tool.",
    styleHints: aesthetics,
  };

  const baseCaption = `${track} — ${artist}\n${genreLine}\n\n${mood}, understated, late-night electronic.`;
  const sharedVisual = `${visual} Keep motion slow, grainy, and non-commercial. ${voice}`;

  const platforms: PlannerPlatformPack[] = [
    {
      platform: "instagram",
      contentType: "reel",
      title: `${track} — Instagram Reel`,
      caption: `${baseCaption}\n\nLink in bio.`,
      hashtags,
      videoConcept: `9:16 reel, 15–25s. Soft waveform or abstract visual loop synced to the groove of "${track}". Open on atmosphere, end on artist name quietly.`,
      visualDirection: sharedVisual,
      cta: "Save / share if it fits your night drive.",
      suggestedAudioNote: `Use original audio from "${track}" (WAV).`,
    },
    {
      platform: "youtube",
      contentType: "short",
      title: `${track} — YouTube Short`,
      caption: `${track} by ${artist} · ${genreLine}\n\nQuiet electronic for headphones.`,
      hashtags: slugTags([...hashtags, "youtubeshorts", "electronicmusic"]).slice(0, 12),
      videoConcept: `9:16 Short, 20–40s. Minimal visual: washed stills or slow pans, subtle text "${track}" once. No hype cuts.`,
      visualDirection: sharedVisual,
      cta: "Full track when it lands on streaming.",
      suggestedAudioNote: `Original audio from "${track}".`,
    },
    {
      platform: "tiktok",
      contentType: "video",
      title: `${track} — TikTok`,
      caption: `${track} · ${artist}\n${mood} ${genres[0] || "electronic"}`,
      hashtags: slugTags([...hashtags, "fyp", "electronic", "lofihouse"]).slice(0, 12),
      videoConcept: `9:16 TikTok, 12–25s. Loop-friendly opening hook in the first 2 seconds. Soft texture overlays, avoid trend templates that feel commercial.`,
      visualDirection: sharedVisual,
      cta: "Follow for more quiet electronic.",
      suggestedAudioNote: `Upload "${track}" as original sound.`,
    },
  ];

  return { cover, platforms };
}
