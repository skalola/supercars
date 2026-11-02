"use client";

import { useEffect, useState } from "react";
import { PartDetailBuildActions, type PartDetailFitmentOption, type PartDetailGarageCar } from "./PartDetailBuildActions";
import { NAV_SESSION_EVENT, readCachedNavigationSession } from "@/components/site/navigation-session-cache";

type Props = {
  partId: string;
  partName: string;
  fitmentOptions: PartDetailFitmentOption[];
  compatibleMakeIds: string[];
  compatibleModelIds: string[];
};

let garageCarsRequest: Promise<PartDetailGarageCar[]> | null = null;

export function PartDetailBuildActionsSession(props: Props) {
  const [garageCars, setGarageCars] = useState<PartDetailGarageCar[]>([]);

  useEffect(() => {
    function load() {
      garageCarsRequest ??= fetch("/api/account/part-build-cars", { credentials: "same-origin", cache: "no-store" })
        .then(async (response) => response.ok ? response.json() as Promise<{ garageCars: PartDetailGarageCar[] }> : { garageCars: [] })
        .then((payload) => payload.garageCars);
      garageCarsRequest.then(setGarageCars).catch(() => setGarageCars([]));
    }
    if (readCachedNavigationSession()?.state.isSignedIn) load();
    function handleSession(event: Event) { if ((event as CustomEvent<{ isSignedIn: boolean }>).detail?.isSignedIn) load(); }
    window.addEventListener(NAV_SESSION_EVENT, handleSession);
    return () => window.removeEventListener(NAV_SESSION_EVENT, handleSession);
  }, []);

  return <PartDetailBuildActions key={garageCars.map((car) => car.id).join(":") || "public"} {...props} garageCars={garageCars} />;
}
