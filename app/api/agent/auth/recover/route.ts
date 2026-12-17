import { NextResponse } from "next/server";
import {
  createSession,
  resetOwnerPassword,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  sessionCookieOptions,
  userCount,
} from "@/lib/agent/auth";
import { allowRequest, clientIp } from "@/lib/agent/rate-limit";
import { recoverSchema, zodError } from "@/lib/agent/validation";
import { getIdentity, requireTeamRole } from "../../../../../cursor/identity";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if ((process.env.CURSOR_APP_ID?.trim() ?? "") === "") {
      return NextResponse.json({ error: "Owner recovery is only available on the published app." }, { status: 404 });
    }
    if (!allowRequest(`recover:${clientIp(request)}`, 5, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many recovery attempts. Try again later." }, { status: 429 });
    }

    const identity = await getIdentity(request);
    if (!identity.verified || identity.kind !== "person") {
      return NextResponse.json(
        { error: "Sign in with your Grok Build account before resetting the owner password." },
        { status: 401 },
      );
    }
    if (identity.appVisibility === "team") {
      const admin = requireTeamRole(identity, ["admin"]);
      if (admin instanceof Response) {
        return NextResponse.json(
          { error: "Only a team admin can reset the Marketing Agent owner password." },
          { status: 403 },
        );
      }
    }

    if ((await userCount()) === 0) {
      return NextResponse.json({ error: "Create the owner account first." }, { status: 409 });
    }

    const body = recoverSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json({ error: zodError(body.error) }, { status: 400 });
    }

    const owner = await resetOwnerPassword(body.data.password);
    const token = await createSession(owner.id);
    const response = NextResponse.json({ user: owner });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_MAX_AGE));
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Recovery failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
