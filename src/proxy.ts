import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session-token";

/**
 * Optimistic route protection: send signed-out visitors to /login and
 * signed-in admins away from /login. Real authorization happens again in
 * requireAdmin() inside every page and Server Action.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Never intercept Next.js internals or static assets
  if (pathname.startsWith("/_next")) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value).catch(
    () => null,
  );

  const isLoginPage = pathname === "/login";

  // API routes answer with 401 so fetch() callers see the failure instead of
  // silently following a redirect to the login page's HTML.
  if (!session && pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  if (!session && !isLoginPage) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (session && isLoginPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Run on app pages only — skip Next internals, icons and public brand assets.
  matcher: ["/((?!_next|brand/|icon.png|apple-icon.png|favicon.ico|robots.txt).*)"],
};
