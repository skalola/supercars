export function hasSameCredentialOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const initiatingOrigin = new URL(origin);
    const requestUrl = new URL(request.url);
    const receivedHost = request.headers.get("host");
    return origin === initiatingOrigin.origin && initiatingOrigin.protocol === requestUrl.protocol
      && (receivedHost ? initiatingOrigin.host === receivedHost.toLowerCase() : initiatingOrigin.host === requestUrl.host);
  } catch {
    return false;
  }
}
