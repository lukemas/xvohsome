import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "xv_agent_session";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAgentPage = pathname === "/agent" || pathname.startsWith("/agent/");
  const isAgentApi = pathname.startsWith("/api/agent/");
  if (!isAgentPage && !isAgentApi) return NextResponse.next();

  const openPage = pathname === "/agent/login" || pathname === "/agent/setup";
  const openApi =
    pathname === "/api/agent/auth/status" ||
    pathname === "/api/agent/auth/login" ||
    pathname === "/api/agent/auth/setup" ||
    pathname === "/api/agent/auth/recover" ||
    pathname === "/api/agent/auth/logout" ||
    // Authenticated by N8N_CALLBACK_SECRET / HMAC inside the route, not by session cookie.
    pathname === "/api/agent/automation/callbacks";

  if (openPage || openApi) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) return NextResponse.next();

  if (isAgentApi) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const login = request.nextUrl.clone();
  login.pathname = "/agent/login";
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/agent", "/agent/:path*", "/api/agent/:path*"],
};
