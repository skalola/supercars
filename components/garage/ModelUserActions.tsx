"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleGarageItem } from "@/app/actions/garage";
import {
  NAV_SESSION_EVENT,
  readCachedNavigationSession,
} from "@/components/site/navigation-session-cache";

type ModelState = { saved: boolean; claimedVin: string | null };

export function ModelUserActions({
  modelId,
  returnPath,
  partsHref,
}: {
  modelId: string;
  returnPath: string;
  partsHref: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<ModelState>({ saved: false, claimedVin: null });
  const isSignedIn = useSyncExternalStore(
    subscribeToNavigationSession,
    getNavigationSignedInSnapshot,
    () => false,
  );
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isSignedIn) return;
    const controller = new AbortController();
    fetch(`/api/account/model-state?modelId=${encodeURIComponent(modelId)}`, {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.json() as Promise<ModelState> : null)
      .then((result) => { if (result) setState(result); })
      .catch(() => undefined);
    return () => {
      controller.abort();
    };
  }, [isSignedIn, modelId]);

  function toggleSaved() {
    if (!isSignedIn) {
      router.push(`/login?returnTo=${encodeURIComponent(returnPath)}`);
      return;
    }
    const previous = state.saved;
    setState((current) => ({ ...current, saved: !current.saved }));
    startTransition(async () => {
      const result = await toggleGarageItem(modelId);
      if (!result.ok) {
        setState((current) => ({ ...current, saved: previous }));
        if (result.reason === "unauthenticated") router.push(`/login?returnTo=${encodeURIComponent(returnPath)}`);
        return;
      }
      setState((current) => ({ ...current, saved: Boolean(result.saved) }));
    });
  }

  return (
    <aside className="vehicle-intelligence-actions model-intelligence-actions" aria-label="Model actions">
      <button type="button" onClick={toggleSaved} disabled={isPending}>
        <span aria-hidden="true">{state.saved ? "✓" : "♡"}</span>
        {state.saved ? "Remove Dream Car" : "Add to Dream Garage"}
      </button>
      {state.claimedVin ? (
        <Link href={`/vehicle/${state.claimedVin}`}><span aria-hidden="true">▣</span>View Passport</Link>
      ) : (
        <Link href={`/claim/${modelId}`}><span aria-hidden="true">▣</span>Claim This Car</Link>
      )}
      <Link href={partsHref}><span aria-hidden="true">⌘</span>View Parts</Link>
    </aside>
  );
}

function subscribeToNavigationSession(onStoreChange: () => void) {
  window.addEventListener(NAV_SESSION_EVENT, onStoreChange);
  return () => window.removeEventListener(NAV_SESSION_EVENT, onStoreChange);
}

function getNavigationSignedInSnapshot() {
  return Boolean(readCachedNavigationSession()?.state.isSignedIn);
}
