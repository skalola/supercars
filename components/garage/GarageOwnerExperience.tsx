"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import GarageTabs, {
  type GarageClaimedVehicle,
  type GaragePreviousVehicle,
  type GarageSavedVehicle,
} from "@/app/garage/GarageTabs";
import GarageSupportRail, {
  type GarageRecentActivityItem,
  type GarageServiceWatchItem,
} from "@/app/garage/GarageSupportRail";
import GarageShareMenu from "@/app/garage/GarageShareMenu";
import type { GaragePartCatalogOptions } from "@/app/garage/GaragePartListings";
import type { GaragePartListing } from "@/lib/parts/user-part-marketplace";
import {
  NAV_SESSION_EVENT,
  readCachedNavigationSession,
} from "@/components/site/navigation-session-cache";

type OwnerState = {
  isOwner: boolean;
  partListings?: GaragePartListing[];
  partCatalog?: GaragePartCatalogOptions | null;
};

const ownerRequests = new Map<string, Promise<OwnerState>>();

type GarageOwnerExperienceProps = {
  username: string;
  displayName: string;
  claimedVehicles: GarageClaimedVehicle[];
  savedVehicles: GarageSavedVehicle[];
  previousVehicles: GaragePreviousVehicle[];
  publicPartListings: GaragePartListing[];
  serviceWatch: GarageServiceWatchItem[];
  recentActivity: GarageRecentActivityItem[];
};

export function GarageOwnerActions({ username, displayName }: Pick<GarageOwnerExperienceProps, "username" | "displayName">) {
  const owner = useGarageOwner(username);
  return (
    <div className={owner.isOwner ? "garage-profile-actions" : "garage-profile-actions is-public"}>
      {owner.isOwner ? (
        <Link href="/makes" className="garage-header-add-button">
          <span className="garage-button-plus" aria-hidden="true" />
          Add Car
        </Link>
      ) : null}
      <GarageShareMenu username={username} displayName={displayName} />
    </div>
  );
}

export function GarageOwnerDashboard({
  username,
  claimedVehicles,
  savedVehicles,
  previousVehicles,
  publicPartListings,
  serviceWatch,
  recentActivity,
}: Omit<GarageOwnerExperienceProps, "displayName">) {
  const owner = useGarageOwner(username);
  const partListings = owner.isOwner ? owner.partListings ?? publicPartListings : publicPartListings;

  return (
    <section id="garage-collection" className="garage-dashboard-layout" aria-label="Garage dashboard">
      <GarageTabs
        key={owner.isOwner ? "owner" : "public"}
        claimedVehicles={claimedVehicles}
        savedVehicles={savedVehicles}
        previousVehicles={previousVehicles}
        partListings={partListings}
        partCatalog={owner.isOwner ? owner.partCatalog ?? null : null}
        isOwner={owner.isOwner}
      />
      <aside className="garage-support-grid" aria-label="Garage social summary">
        <GarageSupportRail
          serviceWatch={serviceWatch}
          recentActivity={recentActivity}
          isOwner={owner.isOwner}
          garageHref={`/garage/${username}`}
          trackerHref={`/garage/${username}/trackers`}
        />
      </aside>
    </section>
  );
}

function useGarageOwner(username: string) {
  const [state, setState] = useState<OwnerState>({ isOwner: false });

  useEffect(() => {
    function loadOwnerState() {
      let request = ownerRequests.get(username);
      if (!request) {
        request = fetch(`/api/account/garage-owner?${new URLSearchParams({ username })}`, {
          credentials: "same-origin",
          cache: "no-store",
        }).then(async (response) => response.ok ? response.json() as Promise<OwnerState> : { isOwner: false });
        ownerRequests.set(username, request);
      }
      request.then(setState).catch(() => setState({ isOwner: false }));
    }

    if (readCachedNavigationSession()?.state.isSignedIn) loadOwnerState();
    function handleSession(event: Event) {
      if ((event as CustomEvent<{ isSignedIn: boolean }>).detail?.isSignedIn) loadOwnerState();
    }
    window.addEventListener(NAV_SESSION_EVENT, handleSession);
    return () => window.removeEventListener(NAV_SESSION_EVENT, handleSession);
  }, [username]);

  return state;
}
