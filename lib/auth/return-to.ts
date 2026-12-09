import { DEVELOPER_ORIGIN, getCanonicalDeveloperPath, isDeveloperPath } from "@/lib/developer-host";

const validationOrigin = "https://supercardash.com";

export function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== "string") return "";
  const path = value.trim();
  const pathname = path.split(/[?#]/, 1)[0];
  const hasControlCharacter = Array.from(pathname).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
  if (!path.startsWith("/") || path.startsWith("//") || pathname.includes("\\") || hasControlCharacter || /%2f|%5c/i.test(pathname)) return "";
  try {
    const parsed = new URL(path, validationOrigin);
    if (parsed.origin !== validationOrigin || parsed.pathname.startsWith("//")) return "";
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return "";
  }
}

export function loginHref(returnTo: string, register = false) {
  return `/login?${new URLSearchParams({ returnTo: sanitizeReturnTo(returnTo), ...(register ? { mode: "register" } : {}) })}`;
}

export function postSignInPath(returnTo: string, fallback = "/garage") {
  // OAuth finishes on the account host. The signed-in login route then resumes
  // a developer request after Auth.js has issued the shared session.
  const path = sanitizeReturnTo(returnTo);
  return isDeveloperPath(path) ? loginHref(path) : path || fallback;
}

export function signedInDestination(returnTo: string, headers: Pick<Headers, "get">) {
  const path = sanitizeReturnTo(returnTo);
  if (!path) return "";
  const url = new URL(path, validationOrigin);
  // Next.js forwards the public host when it renders a redirect from a server action.
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").toLowerCase();
  const canonicalAccountHost = host === "supercardash.com" || host === "www.supercardash.com";
  if (!canonicalAccountHost || !isDeveloperPath(url.pathname)) return path;
  return DEVELOPER_ORIGIN + getCanonicalDeveloperPath(url.pathname) + url.search + url.hash;
}
