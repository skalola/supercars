"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  NAV_SESSION_EVENT,
  readCachedNavigationSession,
} from "@/components/site/navigation-session-cache";

type VehicleUserStateValue = {
  isSignedIn: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  saved: boolean;
  setSaved: (saved: boolean) => void;
};

const VehicleUserStateContext = createContext<VehicleUserStateValue>({
  isSignedIn: false,
  isOwner: false,
  isAdmin: false,
  saved: false,
  setSaved: () => undefined,
});

export function VehicleUserStateProvider({ vin, children }: { vin: string; children: ReactNode }) {
  const isSignedIn = useSyncExternalStore(subscribeToNavigationSession, getNavigationSignedInSnapshot, () => false);
  const [state, setState] = useState({ isOwner: false, isAdmin: false, saved: false });

  useEffect(() => {
    if (!isSignedIn) return;
    const controller = new AbortController();
    fetch(`/api/account/vehicle-state?vin=${encodeURIComponent(vin)}`, {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => response.ok ? response.json() as Promise<typeof state> : null)
      .then((result) => { if (result) setState(result); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [isSignedIn, vin]);

  return (
    <VehicleUserStateContext.Provider value={{
      isSignedIn,
      ...state,
      setSaved: (saved) => setState((current) => ({ ...current, saved })),
    }}>
      {children}
    </VehicleUserStateContext.Provider>
  );
}

export function useVehicleUserState() {
  return useContext(VehicleUserStateContext);
}

function subscribeToNavigationSession(onStoreChange: () => void) {
  window.addEventListener(NAV_SESSION_EVENT, onStoreChange);
  return () => window.removeEventListener(NAV_SESSION_EVENT, onStoreChange);
}

function getNavigationSignedInSnapshot() {
  return Boolean(readCachedNavigationSession()?.state.isSignedIn);
}
