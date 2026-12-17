import { NextResponse } from "next/server";
import { findOwnerUser, getRequestSession, userCount } from "@/lib/agent/auth";
import { databaseMode } from "@/lib/agent/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const count = await userCount();
    const session = await getRequestSession();
    const owner = count > 0 ? await findOwnerUser() : null;
    return NextResponse.json({
      setupRequired: count === 0,
      authenticated: Boolean(session),
      user: session?.user ?? null,
      ownerEmail: owner?.email ?? null,
      recoverAvailable: (process.env.CURSOR_APP_ID?.trim() ?? "") !== "" && count > 0,
      databaseMode: databaseMode(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Status check failed.";
    return NextResponse.json(
      {
        error: message,
        setupRequired: null,
        authenticated: false,
        user: null,
        ownerEmail: null,
        recoverAvailable: false,
        databaseMode: databaseMode(),
      },
      { status: 503 },
    );
  }
}
