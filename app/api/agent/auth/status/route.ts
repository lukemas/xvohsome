import { NextResponse } from "next/server";
import { getRequestSession, userCount } from "@/lib/agent/auth";
import { databaseMode } from "@/lib/agent/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const count = await userCount();
    const session = await getRequestSession();
    return NextResponse.json({
      setupRequired: count === 0,
      authenticated: Boolean(session),
      user: session?.user ?? null,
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
        databaseMode: databaseMode(),
      },
      { status: 503 },
    );
  }
}
