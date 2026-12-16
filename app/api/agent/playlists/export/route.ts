import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { buildPlaylistDatabaseWorkbook } from "@/lib/agent/export-playlists-xlsx";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const url = new URL(request.url);
    const releaseId = url.searchParams.get("releaseId") || undefined;
    const buffer = await buildPlaylistDatabaseWorkbook(session.workspaceId, releaseId);
    const filename = `xvohsome-playlist-database-${new Date().toISOString().slice(0, 10)}.xlsx`;
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not export XLSX.";
    return jsonError(message, 500);
  }
}
