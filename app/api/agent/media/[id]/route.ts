import { NextResponse } from "next/server";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { getMediaAsset } from "@/lib/agent/queries";
import { getObject } from "@/lib/agent/storage";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  const { id } = await params;
  try {
    const asset = await getMediaAsset(session.workspaceId, id);
    if (!asset) return jsonError("File not found.", 404);
    const stored = await getObject(
      asset.storage_backend as "local" | "supabase",
      String(asset.storage_key),
    );
    return new NextResponse(new Uint8Array(stored.bytes), {
      headers: {
        "Content-Type": String(asset.mime_type || stored.mimeType || "application/octet-stream"),
        "Content-Length": String(stored.bytes.byteLength),
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="${String(asset.original_filename).replace(/"/g, "")}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not read file.";
    return jsonError(message, 500);
  }
}
