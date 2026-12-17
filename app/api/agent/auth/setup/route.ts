import { NextResponse } from "next/server";
import {
  createOwner,
  createSession,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  sessionCookieOptions,
  userCount,
} from "@/lib/agent/auth";
import { allowRequest, clientIp } from "@/lib/agent/rate-limit";
import { setupSchema, zodError } from "@/lib/agent/validation";
import { getIdentity, requireTeamRole } from "../../../../../cursor/identity";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!allowRequest(`setup:${clientIp(request)}`, 5, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many setup attempts. Try again later." }, { status: 429 });
    }

    // On Cursor-hosted private/team apps, only an authorized viewer may claim the permanent owner.
    if ((process.env.CURSOR_APP_ID?.trim() ?? "") !== "") {
      const identity = await getIdentity(request);
      if (!identity.verified || identity.kind !== "person") {
        return NextResponse.json(
          { error: "Sign in with your Cursor account before creating the owner." },
          { status: 401 },
        );
      }
      if (identity.appVisibility === "team") {
        const admin = requireTeamRole(identity, ["admin"]);
        if (admin instanceof Response) {
          return NextResponse.json(
            { error: "Only a team admin can create the Marketing Agent owner account." },
            { status: 403 },
          );
        }
      }
    }

    if ((await userCount()) > 0) {
      return NextResponse.json({ error: "Setup is already complete. Sign in instead." }, { status: 409 });
    }
    const body = setupSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json({ error: zodError(body.error) }, { status: 400 });
    }

    // Re-check after parse to shrink the race window before createOwner.
    if ((await userCount()) > 0) {
      return NextResponse.json({ error: "Setup is already complete. Sign in instead." }, { status: 409 });
    }

    const session = await createOwner(body.data);
    const token = await createSession(session.user.id);
    const response = NextResponse.json({ user: session.user });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_MAX_AGE));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Setup failed.";
    // Unique email / concurrent first-setup races surface as conflicts.
    if (/unique|duplicate|already/i.test(message)) {
      return NextResponse.json({ error: "Setup is already complete. Sign in instead." }, { status: 409 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
