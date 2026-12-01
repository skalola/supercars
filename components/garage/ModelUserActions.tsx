"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleGarageItem } from "@/app/actions/garage";
import { getNavigationSessionSnapshot } from "@/components/site/navigation-session-cache";
import { usePrivateViewer } from "@/components/site/use-private-viewer";

type ModelState = { saved: boolean; claimedVin: string | null };
const PUBLIC_MODEL_STATE: ModelState = { saved: false, claimedVin: null };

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
  const { data, userId, isSignedIn, isReady, setData, refresh } = usePrivateViewer<ModelState>(`/api/account/model-state?modelId=${encodeURIComponent(modelId)}`);
  const state = data ?? PUBLIC_MODEL_STATE;
  const [isPending, startTransition] = useTransition();

  function toggleSaved() {
    if (!isSignedIn) {
      router.push(`/login?returnTo=${encodeURIComponent(returnPath)}`);
      return;
    }
    if (!isReady || isPending || getNavigationSessionSnapshot()?.userId !== userId) return;
    const previous = state.saved;
    setData((current) => ({ ...current, saved: !previous }));
    startTransition(async () => {
      try {
        const result = await toggleGarageItem(modelId);
        if (getNavigationSessionSnapshot()?.userId !== userId) return;
        if (!result.ok) {
          setData((current) => ({ ...current, saved: previous }));
          if (result.reason === "unauthenticated") router.push(`/login?returnTo=${encodeURIComponent(returnPath)}`);
          return;
        }
        setData((current) => ({ ...current, saved: Boolean(result.saved) }));
      } catch {
        setData((current) => ({ ...current, saved: previous }));
      } finally {
        // Removing a saved model can also release its VIN. Re-read the actual
        // ownership result instead of replacing verified fields with defaults.
        refresh();
      }
    });
  }

  return (
    <aside className="vehicle-intelligence-actions model-intelligence-actions" aria-label="Model actions">
      <button type="button" onClick={toggleSaved} disabled={isPending || (isSignedIn && !isReady)}>
        <span aria-hidden="true">{state.saved ? "✓" : "♡"}</span>
        {state.saved ? "Remove Dream Car" : "Add to Dream Garage"}
      </button>
      {state.claimedVin ? (
        <Link href={`/vehicle/${state.claimedVin}`}><span aria-hidden="true">▣</span>View Passport</Link>
      ) : (
        <Link href={`/claim/${modelId}`}><span aria-hidden="true">▣</span>Claim This Car</Link>
      )}
      <Link href={partsHref}><span aria-hidden="true">⌘</span>View Parts</Link>
      <Link href={`/mechanic?modelId=${encodeURIComponent(modelId)}`}>Ask the mechanic</Link>
    </aside>
  );
}
