type AuthEnvironment = Readonly<Record<string, string | undefined>>;

// Preserve this name: Auth.js also uses the cookie name as the JWT decoding salt.
const SHARED_SESSION_COOKIE_NAME = "__Secure-supercardash.session-token";

export function getSharedSessionCookie(environment: AuthEnvironment) {
  if (
    environment.NODE_ENV !== "production"
    || environment.VERCEL_ENV === "preview"
    || environment.VERCEL_ENV === "development"
  ) return undefined;

  // Use configured deployment origins only. A request Host header must never
  // decide which domain receives an authentication cookie.
  const configuredOrigin = environment.AUTH_URL?.trim()
    || environment.NEXTAUTH_URL?.trim()
    || environment.NEXT_PUBLIC_APP_URL?.trim()
    || environment.APP_URL?.trim();

  if (configuredOrigin) {
    try {
      const origin = new URL(configuredOrigin);
      const hostname = origin.hostname.toLowerCase();
      const isOfficialOrigin = hostname === "supercardash.com" || hostname.endsWith(".supercardash.com");
      if (origin.protocol !== "https:" || !isOfficialOrigin) return undefined;
    } catch {
      return undefined;
    }
  }

  // Legacy official deployments did not require an explicit origin to choose
  // this cookie. Keep that contract unless a configured origin/deployment says
  // otherwise, so upgrading alone does not invalidate existing sessions.
  return {
    name: SHARED_SESSION_COOKIE_NAME,
    options: {
      domain: ".supercardash.com",
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      secure: true,
    },
  };
}

export function getGoogleCredentials(environment: AuthEnvironment) {
  return {
    clientId: environment.AUTH_GOOGLE_ID?.trim() || environment.GOOGLE_CLIENT_ID?.trim() || undefined,
    clientSecret: environment.AUTH_GOOGLE_SECRET?.trim() || environment.GOOGLE_CLIENT_SECRET?.trim() || undefined,
  };
}
