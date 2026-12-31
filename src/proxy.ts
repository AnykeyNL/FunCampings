import { NextResponse, type NextRequest } from "next/server";

/**
 * Dutch is served without a prefix (`/agenda`), English under `/en` (`/en/agenda`).
 * Internally every page lives under `app/[lang]`, so Dutch URLs are rewritten to `/nl/...`
 * and explicit `/nl/...` URLs redirect to the clean version.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/en" || pathname.startsWith("/en/")) return NextResponse.next();

  if (pathname === "/nl" || pathname.startsWith("/nl/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  const url = request.nextUrl.clone();
  url.pathname = `/nl${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next|api|admin|.*\\..*).*)"],
};
