export const DEVELOPER_ORIGIN = "https://developers.supercardash.com";

export function isDeveloperHostname(hostname: string) {
  const normalized = hostname.toLowerCase().split(":")[0];
  return normalized === "developers.supercardash.com" || normalized === "developers.localhost";
}

export function isDeveloperPath(path: string) {
  const pathname = path.split(/[?#]/, 1)[0];
  return pathname === "/developers" || pathname.startsWith("/developers/");
}

export function getCanonicalDeveloperPath(pathname: string) {
  if (pathname === "/developers" || pathname === "/developers/") return "/";
  return pathname.startsWith("/developers/") ? pathname.slice("/developers".length) : pathname;
}
