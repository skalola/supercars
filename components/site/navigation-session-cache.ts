export const NAV_SESSION_KEY = "supercar-dash:nav-session";
export const NAV_SESSION_EVENT = "supercar-dash:navigation-session";

export type CachedNavigationSession = {
  cachedAt: number;
  state: {
    isSignedIn: boolean;
    garageHref?: string | null;
    [key: string]: unknown;
  };
};

export function readCachedNavigationSession(): CachedNavigationSession | null {
  try {
    const value = window.sessionStorage.getItem(NAV_SESSION_KEY);
    return value ? JSON.parse(value) as CachedNavigationSession : null;
  } catch {
    return null;
  }
}

export function notifyNavigationSession(state: { isSignedIn: boolean }) {
  window.dispatchEvent(new CustomEvent(NAV_SESSION_EVENT, { detail: state }));
}

export function clearCachedNavigationSession() {
  try {
    window.sessionStorage.removeItem(NAV_SESSION_KEY);
  } catch {
    // Authentication does not depend on browser storage.
  }
}
