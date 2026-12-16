import { NextResponse } from "next/server";
import {
  createOwner,
  createSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  sessionCookieOptions,
  userCount,
} from "@/lib/agent/auth";
import { setupSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if ((await userCount()) > 0) {
      return NextResponse.json({ error: "Setup is already complete. Sign in instead." }, { status: 409 });
    }
    const body = setupSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json({ error: zodError(body.error) }, { status: 400 });
    }
    const session = await createOwner(body.data);
    const token = await createSession(session.user.id);
    const response = NextResponse.json({ user: session.user });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_MAX_AGE));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Setup failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
