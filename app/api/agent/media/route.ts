import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { sql } from "@/lib/agent/db";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getRelease } from "@/lib/agent/queries";
import { putObject } from "@/lib/agent/storage";

export const runtime = "nodejs";

const ARTWORK_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const AUDIO_TYPES = new Set(["audio/wav", "audio/x-wav", "audio/wave", "audio/mpeg", "audio/mp3"]);
const MAX_ARTWORK = 12 * 1024 * 1024;
const MAX_AUDIO = 80 * 1024 * 1024;

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;

  try {
    const form = await request.formData();
    const file = form.get("file");
    const kind = String(form.get("kind") ?? "");
    const releaseId = String(form.get("releaseId") ?? "");
    const trackId = String(form.get("trackId") ?? "");

    if (!(file instanceof File)) return jsonError("Choose a file to upload.");
    if (kind !== "artwork" && kind !== "audio") return jsonError("Upload kind must be artwork or audio.");
    if (!releaseId) return jsonError("releaseId is required.");

    const release = await getRelease(session.workspaceId, releaseId);
    if (!release) return jsonError("Release not found.", 404);

    const mime = file.type || "application/octet-stream";
    if (kind === "artwork" && !ARTWORK_TYPES.has(mime)) {
      return jsonError("Artwork must be a JPEG, PNG, or WebP image.");
    }
    if (kind === "audio" && !AUDIO_TYPES.has(mime) && !/\.(wav|mp3)$/i.test(file.name)) {
      return jsonError("Audio must be a WAV or MP3 file.");
    }
    if (kind === "artwork" && file.size > MAX_ARTWORK) return jsonError("Artwork must be 12 MB or smaller.");
    if (kind === "audio" && file.size > MAX_AUDIO) return jsonError("Audio must be 80 MB or smaller.");
    if (kind === "audio" && !trackId) return jsonError("trackId is required for audio uploads.");

    if (kind === "audio") {
      const track = release.tracks.find((item) => item.id === trackId);
      if (!track) return jsonError("Track not found.", 404);
    }

    const assetId = crypto.randomUUID();
    const ext = extensionFor(file.name, mime, kind);
    const storageKey = `${session.workspaceId}/${assetId}${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    const backend = await putObject(storageKey, bytes, mime === "application/octet-stream" ? guessMime(ext) : mime);

    await sql(
      `insert into media_assets
        (id, workspace_id, kind, original_filename, mime_type, byte_size, storage_backend, storage_key)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        assetId,
        session.workspaceId,
        kind,
        file.name.slice(0, 240),
        mime === "application/octet-stream" ? guessMime(ext) : mime,
        file.size,
        backend,
        storageKey,
      ],
    );

    if (kind === "artwork") {
      await sql(`update releases set artwork_asset_id = $1, updated_at = now() where id = $2`, [
        assetId,
        releaseId,
      ]);
    } else {
      await sql(`update tracks set audio_asset_id = $1, updated_at = now() where id = $2`, [assetId, trackId]);
      await sql(`update releases set updated_at = now() where id = $1`, [releaseId]);
    }

    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "media.uploaded",
      summary:
        kind === "artwork"
          ? `Artwork uploaded for ${release.title}.`
          : `Audio uploaded for a track on ${release.title}.`,
      entityType: "media_asset",
      entityId: assetId,
    });

    const updated = await getRelease(session.workspaceId, releaseId);
    return NextResponse.json({ release: updated, assetId, storageBackend: backend }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed.";
    return jsonError(message, 500);
  }
}

function extensionFor(filename: string, mime: string, kind: string): string {
  const fromName = filename.toLowerCase().match(/\.(jpe?g|png|webp|wav|mp3)$/)?.[0];
  if (fromName) return fromName === ".jpeg" ? ".jpg" : fromName;
  if (kind === "artwork") {
    if (mime === "image/png") return ".png";
    if (mime === "image/webp") return ".webp";
    return ".jpg";
  }
  return mime.includes("wav") ? ".wav" : ".mp3";
}

function guessMime(ext: string): string {
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".wav") return "audio/wav";
  if (ext === ".mp3") return "audio/mpeg";
  return "image/jpeg";
}
