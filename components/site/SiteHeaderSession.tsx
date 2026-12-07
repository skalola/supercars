"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { SiteHeader } from "@/components/site/SiteHeader";
import { signedOutSessionNavigation } from "@/lib/auth/session-context";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import {
  clearCachedNavigationSession,
  listenForNavigationSessionChanges,
  refreshNavigationSession,
} from "@/components/site/navigation-session-cache";

export function SiteHeaderSession() {
  const segment = useSelectedLayoutSegment();
  return segment === "developers" ? null : <SessionHeader />;
}

function SessionHeader() {
  const navigation = useNavigationSession();
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  useEffect(() => {
    // One JWT-only request on a new document verifies any sessionStorage hint
    // and forwards the renewed cookie. Mounted consumers share this request.
    void refreshNavigationSession({ force: true });
    const stopListening = listenForNavigationSessionChanges();
    let focusTimeout: number | undefined;
    const checkWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      // Shared login cookies cross maker subdomains; localStorage signals do not.
      // Merge the paired focus/visibility events, then check the actual cookie
      // even when this origin still has a fresh display hint. No polling.
      window.clearTimeout(focusTimeout);
      focusTimeout = window.setTimeout(() => {
        focusTimeout = undefined;
        void refreshNavigationSession({ force: true });
      }, 150);
    };
    window.addEventListener("focus", checkWhenVisible);
    document.addEventListener("visibilitychange", checkWhenVisible);
    return () => {
      window.clearTimeout(focusTimeout);
      stopListening();
      window.removeEventListener("focus", checkWhenVisible);
      document.removeEventListener("visibilitychange", checkWhenVisible);
    };
  }, []);

  useEffect(() => {
    const previous = previousPath.current;
    previousPath.current = pathname;
    if (previous === pathname) return;
    const sessionActionFinished = previous === "/login" || previous === "/onboarding";
    if (previous === "/onboarding") clearCachedNavigationSession();
    void refreshNavigationSession({ force: sessionActionFinished });
  }, [pathname]);

  return <SiteHeader {...(navigation ?? signedOutSessionNavigation)} />;
}
