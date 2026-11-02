import type { Session } from "next-auth";

export type SessionNavigationContext = {
  isSignedIn: boolean;
  isAdmin: boolean;
  userLabel: string;
  profileHref: string;
  garageHref: string;
  trackersHref: string | null;
  profileImageUrl: string | null;
};

export const signedOutSessionNavigation: SessionNavigationContext = {
  isSignedIn: false,
  isAdmin: false,
  userLabel: "Profile",
  profileHref: "/login",
  garageHref: "/garage",
  trackersHref: null,
  profileImageUrl: null,
};

export function getSessionNavigationContext(session: Session | null): SessionNavigationContext {
  const user = session?.user;
  if (!user?.id) return signedOutSessionNavigation;

  const username = normalizeUsername(user.username);
  const isAdmin = user.role === "ADMIN";
  const garageHref = username ? `/garage/${encodeURIComponent(username)}` : "/garage";

  return {
    isSignedIn: true,
    isAdmin,
    userLabel: username || user.name || user.email || "Profile",
    profileHref: isAdmin ? "/admin" : garageHref,
    garageHref,
    trackersHref: !isAdmin && username ? `${garageHref}/trackers` : null,
    profileImageUrl: isAdmin ? null : user.image || null,
  };
}

function normalizeUsername(value: string | null | undefined) {
  const username = value?.trim();
  return username || null;
}
