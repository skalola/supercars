import {
  signedOutSessionNavigation,
  type SessionNavigationContext,
} from "@/lib/auth/session-context";

export const NAV_SESSION_KEY = "supercar-dash:nav-session";
export const NAV_SESSION_EVENT = "supercar-dash:navigation-session";
const SESSION_CHANGE_KEY = "supercar-dash:session-changed";
const SIGNED_IN_TTL_MS = 30 * 60 * 1000;
const SIGNED_OUT_TTL_MS = 2 * 60 * 1000;
const ERROR_RETRY_MS = 10_000;

export type CachedNavigationSession = {
  cachedAt: number;
  state: SessionNavigationContext;
};

// This store is only a display hint. Server endpoints/actions remain responsible
// for authorization. No session token or private viewer payload is stored here.
let current: CachedNavigationSession | null = null;
let initialized = false;
let generation = 0;
let retryAfter = 0;
let pendingSessionMutations = 0;
let request: { controller: AbortController; promise: Promise<SessionNavigationContext | null> } | null = null;
const listeners = new Set<() => void>();

function isNavigationState(value: unknown): value is SessionNavigationContext {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<SessionNavigationContext>;
  return typeof state.isSignedIn === "boolean"
    && (state.isSignedIn ? typeof state.userId === "string" && state.userId.length > 0 : state.userId === null)
    && typeof state.isAdmin === "boolean"
    && typeof state.userLabel === "string"
    && typeof state.profileHref === "string"
    && typeof state.garageHref === "string"
    && (state.expiresAt === null || typeof state.expiresAt === "string");
}

function hasUsableDisplay(cached: CachedNavigationSession, now = Date.now()) {
  const expiresAt = cached.state.expiresAt ? Date.parse(cached.state.expiresAt) : null;
  return Number.isFinite(cached.cachedAt)
    && cached.cachedAt <= now
    && (expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > now));
}

function isFresh(cached: CachedNavigationSession, now = Date.now()) {
  const ttl = cached.state.isSignedIn ? SIGNED_IN_TTL_MS : SIGNED_OUT_TTL_MS;
  return hasUsableDisplay(cached, now) && now - cached.cachedAt < ttl;
}

function withoutAdminShortcut(state: SessionNavigationContext): SessionNavigationContext {
  return state.isAdmin ? { ...state, isAdmin: false, profileHref: state.garageHref } : state;
}

function initialize() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    const raw = window.sessionStorage.getItem(NAV_SESSION_KEY);
    const cached = raw ? JSON.parse(raw) as CachedNavigationSession : null;
    if (cached && isNavigationState(cached.state) && hasUsableDisplay(cached)) {
      current = { ...cached, state: withoutAdminShortcut(cached.state) };
    }
    else window.sessionStorage.removeItem(NAV_SESSION_KEY);
  } catch {
    // Browser storage is optional; authentication is maintained by the cookie.
  }
}

export function readCachedNavigationSession(): CachedNavigationSession | null {
  initialize();
  return current;
}

export function getNavigationSessionSnapshot(): SessionNavigationContext | null {
  return readCachedNavigationSession()?.state ?? null;
}

export function subscribeNavigationSession(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function emit(state: SessionNavigationContext) {
  // Synchronous notification lets private viewers cancel requests immediately,
  // even when React batches a sign-out and a subsequent sign-in together.
  for (const listener of listeners) listener();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NAV_SESSION_EVENT, { detail: state }));
  }
}

export function notifyNavigationSession(state: SessionNavigationContext) {
  if (!isNavigationState(state)) return;
  initialized = true;
  current = { cachedAt: Date.now(), state };
  try {
    window.sessionStorage.setItem(NAV_SESSION_KEY, JSON.stringify({ ...current, state: withoutAdminShortcut(state) }));
  } catch {
    // In-memory state still works with browser storage disabled.
  }
  emit(state);
}

export function clearCachedNavigationSession() {
  generation += 1;
  request?.controller.abort();
  request = null;
  current = null;
  initialized = true;
  retryAfter = 0;
  try {
    window.sessionStorage.removeItem(NAV_SESSION_KEY);
  } catch {
    // Authentication does not depend on browser storage.
  }
  emit(signedOutSessionNavigation);
}

export function refreshNavigationSession({ force = false }: { force?: boolean } = {}): Promise<SessionNavigationContext | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  // A focus/path change during sign-in or sign-out must not renew the old
  // cookie or become the request that the post-action refresh reuses.
  if (pendingSessionMutations > 0) return Promise.resolve(null);
  initialize();
  if (request) return request.promise;
  if (!force && ((current && isFresh(current)) || Date.now() < retryAfter)) {
    return Promise.resolve(current?.state ?? null);
  }

  const controller = new AbortController();
  const startedGeneration = generation;
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  const pending = Promise.resolve().then(async () => {
    try {
      const response = await fetch("/api/account/navigation", {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });
      const state: unknown = response.status === 401
        ? signedOutSessionNavigation
        : response.ok ? await response.json() : null;
      if (!isNavigationState(state)) throw new Error("Could not confirm the current session.");
      if (controller.signal.aborted || startedGeneration !== generation) return null;
      retryAfter = 0;
      notifyNavigationSession(state);
      return state;
    } catch {
      // A connection failure is not a confirmed logout. Keep the last known
      // display and let the server continue enforcing access on every action.
      if (!controller.signal.aborted && startedGeneration === generation) {
        retryAfter = Date.now() + ERROR_RETRY_MS;
      }
      // The store retains its last display hint, but callers awaiting a forced
      // verification must distinguish a failed check from an authenticated reply.
      return null;
    } finally {
      window.clearTimeout(timeout);
      if (request?.controller === controller) request = null;
    }
  });
  request = { controller, promise: pending };
  return pending;
}

export function broadcastNavigationSessionChange() {
  if (typeof window === "undefined") return;
  try {
    // A signal only: never place identity, credentials or private data in the
    // cross-tab channel. Each receiving tab verifies its own cookie with Auth.js.
    window.localStorage.setItem(SESSION_CHANGE_KEY, `${Date.now()}:${Math.random()}`);
  } catch {
    // Focus/navigation still checks freshness if storage is unavailable.
  }
}

export function listenForNavigationSessionChanges() {
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== SESSION_CHANGE_KEY) return;
    clearCachedNavigationSession();
    void refreshNavigationSession({ force: true });
  };
  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

export async function runSessionMutation<T>(action: () => Promise<T>): Promise<T> {
  pendingSessionMutations += 1;
  clearCachedNavigationSession();
  try {
    return await action();
  } finally {
    // Server Action Set-Cookie headers are applied before this promise settles.
    // Broadcast only after completion, so other tabs cannot re-read the old cookie.
    pendingSessionMutations -= 1;
    if (pendingSessionMutations === 0) {
      clearCachedNavigationSession();
      broadcastNavigationSessionChange();
      await refreshNavigationSession({ force: true });
    }
  }
}
