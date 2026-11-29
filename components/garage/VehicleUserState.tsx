"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePrivateViewer } from "@/components/site/use-private-viewer";

type VehicleViewer = { isOwner: boolean; isAdmin: boolean; saved: boolean };
const PUBLIC_VEHICLE_STATE: VehicleViewer = { isOwner: false, isAdmin: false, saved: false };

type VehicleUserStateValue = {
  userId: string | null;
  isSignedIn: boolean;
  isReady: boolean;
  isOwner: boolean;
  isAdmin: boolean;
  saved: boolean;
  setSaved: (saved: boolean) => void;
  refreshState: () => void;
};

const VehicleUserStateContext = createContext<VehicleUserStateValue>({
  userId: null,
  isSignedIn: false,
  isReady: false,
  isOwner: false,
  isAdmin: false,
  saved: false,
  setSaved: () => undefined,
  refreshState: () => undefined,
});

export function VehicleUserStateProvider({ vin, children }: { vin: string; children: ReactNode }) {
  const { data, userId, isSignedIn, isReady, setData, refresh } = usePrivateViewer<VehicleViewer>(`/api/account/vehicle-state?vin=${encodeURIComponent(vin)}`);
  const state = data ?? PUBLIC_VEHICLE_STATE;

  return (
    <VehicleUserStateContext.Provider value={{
      userId,
      isSignedIn,
      isReady,
      ...state,
      setSaved: (saved) => setData((current) => ({ ...current, saved })),
      refreshState: refresh,
    }}>
      {children}
    </VehicleUserStateContext.Provider>
  );
}

export function useVehicleUserState() {
  return useContext(VehicleUserStateContext);
}
