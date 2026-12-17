import { NextResponse } from "next/server";
import {
  createSession,
  findUserByEmail,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  sessionCookieOptions,
  userCount,
  verifyPassword,
} from "@/lib/agent/auth";
import { allowRequest, clientIp } from "@/lib/agent/rate-limit";
import { loginSchema, zodError } from "@/lib/agent/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!allowRequest(`login:${clientIp(request)}`, 20, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429 });
    }
    if ((await userCount()) === 0) {
      return NextResponse.json({ error: "Create the owner account first." }, { status: 409 });
    }
    const body = loginSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json({ error: zodError(body.error) }, { status: 400 });
    }
    const user = await findUserByEmail(body.data.email);
    if (!user || !(await verifyPassword(body.data.password, user.password_hash))) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    const token = await createSession(user.id);
    const response = NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name },
    });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_MAX_AGE));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sign in failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
