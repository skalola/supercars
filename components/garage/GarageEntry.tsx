"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  NAV_SESSION_EVENT,
  readCachedNavigationSession,
} from "@/components/site/navigation-session-cache";

type NavigationState = {
  isSignedIn: boolean;
  garageHref?: string | null;
};

export function GarageEntry() {
  const router = useRouter();
  const [resolved, setResolved] = useState(false);

  useEffect(() => {
    function resolveNavigation(state: NavigationState | undefined) {
      if (!state) return;
      if (state.isSignedIn && state.garageHref && state.garageHref !== "/garage") {
        router.replace(state.garageHref);
        return;
      }
      setResolved(true);
    }

    resolveNavigation(readCachedNavigationSession()?.state);
    function handleSession(event: Event) {
      resolveNavigation((event as CustomEvent<NavigationState>).detail);
    }
    window.addEventListener(NAV_SESSION_EVENT, handleSession);
    const fallback = window.setTimeout(() => setResolved(true), 3_000);
    return () => {
      window.removeEventListener(NAV_SESSION_EVENT, handleSession);
      window.clearTimeout(fallback);
    };
  }, [router]);

  if (!resolved) {
    return (
      <main className="garage-page-shell" aria-busy="true">
        <section className="garage-empty-hero">
          <div className="garage-page-eyebrow">Garage</div>
          <h1>Opening Your Garage</h1>
        </section>
      </main>
    );
  }

  return (
    <main className="garage-page-shell">
      <section className="garage-empty-hero">
        <div className="garage-page-eyebrow">Garage</div>
        <h1>Build Your Digital Garage</h1>
        <p>Sign in to claim VIN-backed vehicles, save dream models, and track ownership from one collection view.</p>
        <div className="garage-empty-actions">
          <Link href="/login?returnTo=/garage" className="garage-primary-button">Sign up / Login</Link>
        </div>
      </section>
    </main>
  );
}
