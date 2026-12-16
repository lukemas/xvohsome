import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/agent/activity";
import { isSession, jsonError, requireApiSession } from "@/lib/agent/http";
import { n8nConfigured } from "@/lib/agent/n8n/client";
import { listSocialAccounts, upsertSocialAccount } from "@/lib/agent/phase4";
import { socialAccountSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const accounts = await listSocialAccounts(session.workspaceId);
    return NextResponse.json({
      accounts,
      n8nConfigured: n8nConfigured(),
      note: "Accounts stay disconnected until an n8n OAuth/connect callback provides a real external account id.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list social accounts.";
    return jsonError(message, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (!isSession(session)) return session;
  try {
    const parsed = socialAccountSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(zodError(parsed.error));
    const id = await upsertSocialAccount({
      workspaceId: session.workspaceId,
      platform: parsed.data.platform,
      accountName: parsed.data.accountName,
      externalAccountId: parsed.data.externalAccountId,
      profileUrl: parsed.data.profileUrl,
      status: parsed.data.status ?? "disconnected",
    });
    await recordActivity({
      workspaceId: session.workspaceId,
      actorUserId: session.user.id,
      eventType: "social.account_saved",
      summary: `Social account placeholder saved for ${parsed.data.platform}.`,
      entityType: "social_account",
      entityId: id,
    });
    const accounts = await listSocialAccounts(session.workspaceId);
    return NextResponse.json({ id, accounts }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save social account.";
    return jsonError(message, 500);
  }
}
