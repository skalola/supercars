"use client";

import Link from "next/link";
import { Suspense } from "react";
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
import { usePrivateViewer } from "@/components/site/use-private-viewer";

type OwnerState = {
  isOwner: boolean;
  partListings?: GaragePartListing[];
  partCatalog?: GaragePartCatalogOptions | null;
};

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
      <Suspense fallback={<div className="garage-collection-shell" aria-busy="true">Loading collection…</div>}>
        <GarageTabs
          key={owner.isOwner ? "owner" : "public"}
          claimedVehicles={claimedVehicles}
          savedVehicles={savedVehicles}
          previousVehicles={previousVehicles}
          partListings={partListings}
          partCatalog={owner.isOwner ? owner.partCatalog ?? null : null}
          isOwner={owner.isOwner}
        />
      </Suspense>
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
  const { data } = usePrivateViewer<OwnerState>(`/api/account/garage-owner?${new URLSearchParams({ username })}`);
  return data ?? { isOwner: false };
}
