import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export type StorageBackend = "local" | "supabase";

export function supabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() &&
      process.env.SUPABASE_STORAGE_BUCKET?.trim(),
  );
}

export function activeStorageBackend(): StorageBackend {
  return supabaseConfigured() ? "supabase" : "local";
}

function localRoot(): string {
  return process.env.AGENT_UPLOAD_DIR?.trim() || path.join(process.cwd(), "storage", "agent-uploads");
}

function assertSafeKey(storageKey: string): void {
  if (!/^[a-zA-Z0-9/_-]+(\.[a-zA-Z0-9]+)?$/.test(storageKey) || storageKey.includes("..")) {
    throw new Error("Invalid storage key.");
  }
}

export async function putObject(storageKey: string, bytes: Buffer, mimeType: string): Promise<StorageBackend> {
  assertSafeKey(storageKey);
  if (supabaseConfigured()) {
    const url = `${process.env.SUPABASE_URL!.replace(/\/$/, "")}/storage/v1/object/${process.env.SUPABASE_STORAGE_BUCKET}/${storageKey}`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": mimeType,
        "x-upsert": "true",
      },
      body: new Uint8Array(bytes),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Supabase Storage upload failed (${response.status}). ${detail}`.trim());
    }
    return "supabase";
  }

  // Cursor-hosted apps have no durable disk; allow local writes for demos when Supabase is unset.
  // Files do not survive restarts — configure Supabase for real uploads.
  if (process.env.NODE_ENV === "production" && !(process.env.CURSOR_APP_ID?.trim())) {
    throw new Error(
      "Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET.",
    );
  }

  const fullPath = path.join(localRoot(), storageKey);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, bytes);
  return "local";
}

export async function getObject(
  backend: StorageBackend,
  storageKey: string,
): Promise<{ bytes: Buffer; mimeType?: string }> {
  assertSafeKey(storageKey);
  if (backend === "supabase") {
    if (!supabaseConfigured()) {
      throw new Error("This file is stored in Supabase Storage, which is not configured.");
    }
    const url = `${process.env.SUPABASE_URL!.replace(/\/$/, "")}/storage/v1/object/${process.env.SUPABASE_STORAGE_BUCKET}/${storageKey}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` },
    });
    if (!response.ok) {
      throw new Error(`Supabase Storage read failed (${response.status}).`);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    return { bytes, mimeType: response.headers.get("content-type") ?? undefined };
  }

  const bytes = await readFile(path.join(localRoot(), storageKey));
  return { bytes };
}

export async function deleteObject(backend: StorageBackend, storageKey: string): Promise<void> {
  assertSafeKey(storageKey);
  if (backend === "supabase") {
    if (!supabaseConfigured()) return;
    const url = `${process.env.SUPABASE_URL!.replace(/\/$/, "")}/storage/v1/object/${process.env.SUPABASE_STORAGE_BUCKET}/${storageKey}`;
    await fetch(url, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` },
    });
    return;
  }
  await unlink(path.join(localRoot(), storageKey)).catch(() => undefined);
}
