import { NextResponse, type NextRequest } from "next/server";
import { getCanonicalDeveloperPath, isDeveloperHostname } from "@/lib/developer-host";
import type { ApiConsoleTab } from "@/lib/developer-console-path";
import { getMakerSlugFromHostname } from "@/lib/maker-sites/config";

export { getCanonicalDeveloperPath, isDeveloperHostname };

export function proxy(request: NextRequest) {
  if (process.env.SCD_READ_ONLY_PREVIEW === "1") {
    const path = request.nextUrl.pathname;
    if (!["GET","HEAD"].includes(request.method) || path.startsWith("/api/") ||
        path.startsWith("/login") || path.startsWith("/developers/checkout")) {
      return NextResponse.json({error:"READ_ONLY_PREVIEW"}, {status:403,headers:{"Cache-Control":"private, no-store"}});
    }
    // Do not attach a signed-in account to the review deployment.
    const headers = new Headers(request.headers);
    headers.delete("cookie");
    headers.delete("authorization");
    return NextResponse.next({ request: { headers } });
  }
  const developerHost = isDeveloperHostname(request.headers.get("host") || "");
  const pathname = request.nextUrl.pathname;
  const legacyTab = developerHost || pathname.startsWith("/developers/")
    ? legacyConsoleTab(getCanonicalDeveloperPath(pathname), request.nextUrl.searchParams.get("workflow"))
    : undefined;
  if (legacyTab) {
    const destination = request.nextUrl.clone();
    destination.pathname = developerHost ? "/playground" : "/developers/playground";
    const params = destination.searchParams;
    const dataset = legacyTab === "results" ? params.get("mode") : null;
    if (dataset) params.set("dataset", dataset);
    params.delete("workflow");
    params.set("mode", "api");
    params.set("tab", legacyTab);
    return NextResponse.redirect(destination, 308);
  }

  if (developerHost) {
    if (pathname === "/mechanic" || pathname === "/api/auth/session") return NextResponse.next();
    if (pathname === "/login" || pathname.startsWith("/api/auth/")) {
      const destination = getMainSiteUrl(request);
      if (pathname === "/login" && !destination.searchParams.has("returnTo")) {
        destination.searchParams.set("returnTo", "/developers");
      }
      return NextResponse.redirect(destination, 307);
    }
    const canonicalPath = getCanonicalDeveloperPath(pathname);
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
    { source: "/((?!_next/static|_next/image|favicon.ico).*)", has: [{ type: "host", value: ".*\\.vercel\\.app" }] },
    "/", "/docs", "/playground", "/evaluate", "/pilots", "/integrations", "/console", "/assistant", "/plans", "/data", "/results", "/api", "/billing", "/checkout", "/workflows", "/intelligence", "/pricing", "/setup", "/playground/:path*",
    "/developers/:path*",
    "/models/:path*", "/mechanic", "/garage/:path*", "/login", "/api/auth/:path*",
  ],
};

function legacyConsoleTab(pathname: string, workflow: string | null): ApiConsoleTab | undefined {
  switch (pathname) {
    case "/console": return workflow === "service-shop" ? "service" : "parts";
    case "/data": return "catalog";
    case "/results": return "results";
    case "/integrations": return "integrations";
    case "/api": return "tools";
  }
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
  const isLocalHost = requestHost.split(":")[0].endsWith(".localhost");
  if (isLocalHost) {
    destination.hostname = "localhost";
  } else {
    destination.protocol = "https:";
    destination.hostname = "supercardash.com";
    destination.port = "";
  }
  return destination;
}
