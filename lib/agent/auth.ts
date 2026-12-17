import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { sql } from "./db";
import { XVOHSOME_PROFILE } from "./seed";

const scrypt = promisify(scryptCb);

export const SESSION_COOKIE = "xv_agent_session";
const SESSION_DAYS = 14;

export type AgentUser = {
  id: string;
  email: string;
  name: string;
};

export type AgentSession = {
  user: AgentUser;
  workspaceId: string;
};

/** Shared secret for sessions, password hashing, and OAuth token encryption. */
export function resolveAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  if (secret !== "") return secret;
  // Cursor-hosted apps get a stable per-app secret without asking the owner for one.
  const appId = process.env.CURSOR_APP_ID?.trim() ?? "";
  if (appId !== "") {
    return createHash("sha256").update(`xv-agent-auth:${appId}`).digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is not set.");
  }
  return "dev-only-auth-secret-not-for-production";
}

function authSecret(): string {
  return resolveAuthSecret();
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, `${authSecret()}:${salt}`, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = (await scrypt(password, `${authSecret()}:${salt}`, 64)) as Buffer;
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(expected, derived);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(`${authSecret()}:${token}`).digest("hex");
}

export async function userCount(): Promise<number> {
  const rows = await sql<{ count: string }>("select count(*)::text as count from users");
  return Number(rows[0]?.count ?? 0);
}

export async function createOwner(input: {
  email: string;
  name: string;
  password: string;
}): Promise<AgentSession> {
  const existing = await userCount();
  if (existing > 0) {
    throw new Error("Setup is already complete.");
  }

  const userId = crypto.randomUUID();
  const workspaceId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const passwordHash = await hashPassword(input.password);

  await sql(
    `insert into users (id, email, name, password_hash) values ($1, $2, $3, $4)`,
    [userId, input.email.toLowerCase(), input.name, passwordHash],
  );
  await sql(`insert into workspaces (id, name, slug) values ($1, $2, $3)`, [
    workspaceId,
    "xvohsome",
    "xvohsome",
  ]);
  await sql(
    `insert into workspace_members (workspace_id, user_id, role) values ($1, $2, 'owner')`,
    [workspaceId, userId],
  );
  await sql(
    `insert into artist_profiles (
      id, workspace_id, artist_name, genres, aesthetics, influences,
      visual_identity, communication_style, biography, brand_guidelines
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      profileId,
      workspaceId,
      XVOHSOME_PROFILE.artistName,
      [...XVOHSOME_PROFILE.genres],
      [...XVOHSOME_PROFILE.aesthetics],
      [...XVOHSOME_PROFILE.influences],
      XVOHSOME_PROFILE.visualIdentity,
      XVOHSOME_PROFILE.communicationStyle,
      XVOHSOME_PROFILE.biography,
      XVOHSOME_PROFILE.brandGuidelines,
    ],
  );
  await sql(
    `insert into activity_events (id, workspace_id, actor_user_id, event_type, summary, entity_type, entity_id)
     values ($1, $2, $3, 'workspace.created', $4, 'workspace', $5)`,
    [
      crypto.randomUUID(),
      workspaceId,
      userId,
      "Workspace created and artist profile seeded with the xvohsome brand context.",
      workspaceId,
    ],
  );

  return {
    user: { id: userId, email: input.email.toLowerCase(), name: input.name },
    workspaceId,
  };
}

export async function findUserByEmail(email: string): Promise<(AgentUser & { password_hash: string }) | null> {
  const rows = await sql<AgentUser & { password_hash: string }>(
    `select id, email, name, password_hash from users where email = $1`,
    [email.toLowerCase()],
  );
  return rows[0] ?? null;
}

export async function findOwnerUser(): Promise<AgentUser | null> {
  const rows = await sql<AgentUser>(
    `select u.id, u.email, u.name
     from users u
     join workspace_members m on m.user_id = u.id
     where m.role = 'owner'
     order by u.created_at asc
     limit 1`,
  );
  if (rows[0]) return rows[0];
  const fallback = await sql<AgentUser>(`select id, email, name from users order by created_at asc limit 1`);
  return fallback[0] ?? null;
}

export async function resetOwnerPassword(password: string): Promise<AgentUser> {
  const owner = await findOwnerUser();
  if (!owner) throw new Error("No owner account exists yet. Create one on setup.");
  const passwordHash = await hashPassword(password);
  await sql(`update users set password_hash = $2, updated_at = now() where id = $1`, [owner.id, passwordHash]);
  await sql(`delete from sessions where user_id = $1`, [owner.id]);
  return owner;
}

export async function workspaceForUser(userId: string): Promise<string | null> {
  const rows = await sql<{ workspace_id: string }>(
    `select workspace_id from workspace_members where user_id = $1 order by created_at asc limit 1`,
    [userId],
  );
  return rows[0]?.workspace_id ?? null;
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await sql(
    `insert into sessions (id, user_id, token_hash, expires_at) values ($1, $2, $3, $4)`,
    [crypto.randomUUID(), userId, hashToken(token), expires.toISOString()],
  );
  return token;
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await sql(`delete from sessions where token_hash = $1`, [hashToken(token)]);
}

export async function sessionFromToken(token: string | undefined): Promise<AgentSession | null> {
  if (!token) return null;
  const rows = await sql<{
    user_id: string;
    email: string;
    name: string;
    workspace_id: string;
  }>(
    `select u.id as user_id, u.email, u.name, m.workspace_id
     from sessions s
     join users u on u.id = s.user_id
     join workspace_members m on m.user_id = u.id
     where s.token_hash = $1 and s.expires_at > now()
     order by m.created_at asc
     limit 1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    user: { id: row.user_id, email: row.email, name: row.name },
    workspaceId: row.workspace_id,
  };
}

export async function getRequestSession(): Promise<AgentSession | null> {
  const jar = await cookies();
  return sessionFromToken(jar.get(SESSION_COOKIE)?.value);
}

export function sessionCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;
