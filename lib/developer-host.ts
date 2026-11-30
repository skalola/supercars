export function isDeveloperHostname(hostname: string) {
  const normalized = hostname.toLowerCase().split(":")[0];
  return normalized === "developers.supercardash.com" || normalized === "developers.localhost";
}
