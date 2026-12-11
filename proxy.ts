import { NextResponse, type NextRequest } from "next/server";
import { isDeveloperHostname } from "@/lib/developer-host";
import { getMakerSlugFromHostname } from "@/lib/maker-sites/config";

export { isDeveloperHostname };

export function proxy(request: NextRequest) {
  if (isDeveloperHostname(request.headers.get("host") || "")) {
    if (request.nextUrl.pathname === "/mechanic") return NextResponse.next();
    const canonicalPath = getCanonicalDeveloperPath(request.nextUrl.pathname);
    if (canonicalPath !== request.nextUrl.pathname) {
      const destination = request.nextUrl.clone();
      destination.pathname = canonicalPath;
      return NextResponse.redirect(destination, 308);
    }
    const destination = request.nextUrl.clone();
    destination.pathname = request.nextUrl.pathname === "/"
      ? "/developers"
      : `/developers${request.nextUrl.pathname}`;
    return NextResponse.rewrite(destination);
  }
  const makeSlug = getMakerSlugFromHostname(request.headers.get("host") || "");
  if (!makeSlug) return NextResponse.next();

  if (isMainSiteRoute(request.nextUrl.pathname)) {
    return NextResponse.redirect(getMainSiteUrl(request), 307);
  }

  if (request.nextUrl.pathname === "/" || request.nextUrl.pathname === "/mechanic") {
    const destination = request.nextUrl.clone();
    destination.pathname = `/maker-sites/${makeSlug}${request.nextUrl.pathname === "/" ? "" : "/mechanic"}`;
    return NextResponse.rewrite(destination);
  }

  const modelMatch = request.nextUrl.pathname.match(/^\/models\/([^/]+)\/?$/);
  if (modelMatch) {
    const destination = request.nextUrl.clone();
    destination.pathname = `/make/${makeSlug}/${modelMatch[1]}`;
    return NextResponse.rewrite(destination);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/", "/docs", "/playground", "/evaluate", "/pilots", "/integrations", "/console", "/assistant", "/plans", "/data", "/results", "/api", "/billing", "/workflows", "/setup",
    "/developers/:path*",
    "/models/:path*", "/mechanic", "/garage/:path*", "/login", "/api/auth/:path*",
  ],
};

export function getCanonicalDeveloperPath(pathname: string) {
  if (pathname === "/developers" || pathname === "/developers/") return "/";
  if (pathname.startsWith("/developers/")) return pathname.slice("/developers".length);
  return pathname;
}

function isMainSiteRoute(pathname: string) {
  return pathname === "/garage"
    || pathname.startsWith("/garage/")
    || pathname === "/login"
    || pathname.startsWith("/api/auth/");
}

function getMainSiteUrl(request: NextRequest) {
  const destination = request.nextUrl.clone();
  const requestHost = (request.headers.get("host") || request.nextUrl.host).toLowerCase();
  const isLocalMakerHost = requestHost.split(":")[0].endsWith(".localhost");
  destination.hostname = isLocalMakerHost ? "localhost" : "supercardash.com";
  return destination;
}
