"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toggleGarageItem } from "@/app/actions/garage";
import { useVehicleUserState } from "@/components/garage/VehicleUserState";
import { getNavigationSessionSnapshot } from "@/components/site/navigation-session-cache";
import PurchaseWizard from "@/components/market/PurchaseWizard";
import OwnerSaleControls from "@/components/market/OwnerSaleControls";
import ServiceBookingModule from "./ServiceBookingModule";

type ListingContext = {
  id: string;
  askingPrice: number;
  originalListingUrl: string | null;
  listedByLabel: string | null;
  listedByHref: string | null;
} | null;

export function VehicleUserActions({
  vin,
  modelId,
  year,
  make,
  model,
  mileage,
  color,
  matchingPartsHref,
  listing,
  defaultRule,
}: {
  vin: string;
  modelId: string;
  year: number;
  make: string;
  model: string;
  mileage: number | null;
  color: string | null;
  matchingPartsHref: string;
  listing: ListingContext;
  defaultRule: { id: string; serviceName: string; description: string | null } | null;
}) {
  const router = useRouter();
  const { userId, isSignedIn, isReady, isOwner, saved, setSaved, refreshState } = useVehicleUserState();
  const [isPending, startTransition] = useTransition();
  const mechanicHref = `/mechanic?${new URLSearchParams({ modelId, year: String(year) })}`;

  function toggleFavorite() {
    if (!isSignedIn) {
      router.push(`/login?returnTo=${encodeURIComponent(`/vehicle/${vin}`)}`);
      return;
    }
    if (!isReady || isPending || getNavigationSessionSnapshot()?.userId !== userId) return;
    const previous = saved;
    setSaved(!previous);
    startTransition(async () => {
      try {
        const result = await toggleGarageItem(modelId);
        if (getNavigationSessionSnapshot()?.userId !== userId) return;
        if (!result.ok) {
          setSaved(previous);
          if (result.reason === "unauthenticated") router.push(`/login?returnTo=${encodeURIComponent(`/vehicle/${vin}`)}`);
          return;
        }
        setSaved(Boolean(result.saved));
      } catch {
        setSaved(previous);
      } finally {
        refreshState();
      }
    });
  }

  if (isOwner) {
    return (
      <aside className="vehicle-intelligence-actions" aria-label="Vehicle actions">
        <Link href={`/vehicle/${vin}/edit`}><span aria-hidden="true">✎</span>Edit Passport</Link>
        <ServiceBookingModule vin={vin} makeName={make} defaultRule={defaultRule} />
        <Link href={`/vehicle/${vin}/edit`}><span aria-hidden="true">＋</span>Add Mod</Link>
        <Link href={matchingPartsHref}><span aria-hidden="true">⌘</span>View Parts</Link>
        <Link href={mechanicHref}>Ask the mechanic</Link>
        <OwnerSaleControls vin={vin} isForSale={Boolean(listing)} askingPrice={listing?.askingPrice ?? null} />
      </aside>
    );
  }

  return (
    <aside className="vehicle-intelligence-actions" aria-label="Vehicle actions">
      {listing ? (
        <PurchaseWizard
          vin={vin}
          year={year}
          make={make}
          model={model}
          askingPrice={listing.askingPrice}
          mileage={mileage}
          color={color}
          listingId={listing.id}
          originalListingUrl={listing.originalListingUrl}
          listedByLabel={listing.listedByLabel}
          listedByHref={listing.listedByHref}
        />
      ) : null}
      <button type="button" className={`vehicle-favorite-button${saved ? " is-saved" : ""}`} onClick={toggleFavorite} disabled={isPending || (isSignedIn && !isReady)}>
        <span aria-hidden="true">{saved ? "✓" : "+"}</span>
        {saved ? "Saved" : "Add to favorites"}
      </button>
      {!listing ? <Link href={matchingPartsHref}>View Parts</Link> : null}
      <Link href={mechanicHref}>Ask the mechanic</Link>
    </aside>
  );
}
