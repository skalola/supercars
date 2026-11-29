export type PurchaseListingAuthority = {
  status: string;
  validationStatus: string;
  priceStatus: string | null;
  sellerId: string | null;
  vehicle: {
    ownerId: string | null;
    status: string;
  } | null;
};

export function getPurchaseListingIneligibility(listing: PurchaseListingAuthority): string | null {
  if (listing.status !== "ACTIVE") return "This listing is no longer active.";
  if (listing.validationStatus !== "VALID" || listing.priceStatus === "PRICE_INVALID") {
    return "This listing is not eligible for purchase.";
  }
  if (listing.sellerId) {
    if (!listing.vehicle || listing.vehicle.status !== "CLAIMED" || listing.vehicle.ownerId !== listing.sellerId) {
      return "The seller no longer controls this vehicle.";
    }
  }
  return null;
}
