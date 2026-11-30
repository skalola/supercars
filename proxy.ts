import { NextResponse, type NextRequest } from "next/server";
import { getMakerSlugFromHostname } from "@/lib/maker-sites/config";

export function proxy(request: NextRequest) {
  if (isDeveloperHostname(request.headers.get("host") || "")) {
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

  if (request.nextUrl.pathname === "/") {
    const destination = request.nextUrl.clone();
    destination.pathname = `/maker-sites/${makeSlug}`;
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
    "/", "/docs", "/playground", "/evaluate", "/pilots", "/integrations", "/console", "/assistant", "/data", "/results", "/api",
    "/developers/:path*",
    "/models/:path*", "/garage/:path*", "/login", "/api/auth/:path*",
  ],
};

export function isDeveloperHostname(hostname: string) {
  const normalized = hostname.toLowerCase().split(":")[0];
  return normalized === "developers.supercardash.com" || normalized === "developers.localhost";
}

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
