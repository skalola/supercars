"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import {
  getNavigationSessionSnapshot,
  refreshNavigationSession,
  subscribeNavigationSession,
} from "@/components/site/navigation-session-cache";

export function GarageEntry() {
  const router = useRouter();
  const navigation = useNavigationSession();
  const [waiting, setWaiting] = useState(true);
  const [verified, setVerified] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeNavigationSession(() => {
      if (!active) return;
      // Restoring sessionStorage never emits. A subsequent confirmed server
      // reply can also finish a boot check deferred by an in-flight login action.
      const confirmed = getNavigationSessionSnapshot();
      setVerified(Boolean(confirmed));
      if (confirmed) setWaiting(false);
    });
    // A stored display hint can belong to the account used before a login on
    // another subdomain. Do not navigate until this mount verifies the cookie.
    void refreshNavigationSession({ force: true }).then((confirmed) => {
      if (!active) return;
      setWaiting(false);
      if (confirmed && getNavigationSessionSnapshot() === confirmed) setVerified(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [attempt]);

  useEffect(() => {
    if (!verified || !navigation?.isSignedIn) return;
    const destination = navigation.garageHref === "/garage" ? "/onboarding" : navigation.garageHref;
    router.replace(destination);
  }, [verified, navigation?.isSignedIn, navigation?.garageHref, router]);

  if (!verified || !navigation || navigation.isSignedIn) {
    return (
      <main className="garage-page-shell" aria-busy={waiting}>
        <section className="garage-empty-hero">
          <div className="garage-page-eyebrow">Garage</div>
          <h1>{waiting ? "Opening Your Garage" : "Checking your session"}</h1>
          {!waiting ? (
            <button type="button" className="garage-primary-button" onClick={() => {
              setWaiting(true);
              setVerified(false);
              setAttempt((current) => current + 1);
            }}>
              Try again
            </button>
          ) : null}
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
