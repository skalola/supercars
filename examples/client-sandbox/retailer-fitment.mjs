import { evaluateFitment } from "../../scripts/vehicle-configuration/fitment.mjs";
import { prepareInternalDraftQuote } from "../../modules/demand-recovery/domain/internal-draft-quote.ts";

export function resolveRetailerVehicle(feed) {
  const vehicle = feed.vehicle;
  if (!vehicle) return { status: "VIN_NOT_FOUND" };
  const { identity, configuration, evidenceId } = vehicle;
  if (!Number.isSafeInteger(identity?.year) || !identity.make || !identity.model) return { status: "VIN_NOT_FOUND" };
  if (!Array.isArray(configuration?.installed) || !Number.isSafeInteger(configuration.revision)) {
    return { status: "INSTALLED_CONFIGURATION_REQUIRED", missing: ["reviewed front caliper"], evidence: [] };
  }
  const braking = configuration.installed.filter(row => row.slot === "front.brake");
  const [caliper] = braking;
  if (braking.length !== 1 || caliper.status !== "REVIEWED" || !caliper.part?.catalogId
      || caliper.unresolvedAttributes?.length || !evidenceId) {
    return { status: "INSTALLED_CONFIGURATION_REQUIRED", missing: ["reviewed front caliper"], evidence: [] };
  }
  return {
    status: "RESOLVED", vehicle: `${[identity.year, identity.make, identity.model, identity.variant].filter(Boolean).join(" ")}`,
    vin: vehicle.vin, revision: configuration.revision, installed: caliper.part.catalogId, evidence: [evidenceId],
  };
}

export function quoteRetailerVehicle(feed) {
  const resolved = resolveRetailerVehicle(feed);
  if (resolved.status !== "RESOLVED") return resolved;
  if (!feed.product || !feed.fitmentCatalog) return { status: "FITMENT_UNVERIFIED", evidence: resolved.evidence };
  const fitment = evaluateFitment({
    partId: feed.product.id, position: "front.brake", configuration: feed.vehicle.configuration,
    sources: feed.fitmentCatalog.sources, assertions: feed.fitmentCatalog.assertions,
  });
  const evidence = [...resolved.evidence, ...fitment.evidence.map(item => item.id)];
  if (fitment.status !== "VERIFIED_DIRECT_FIT") return { status: fitment.status, evidence };

  const stock = feed.offers.find(offer => offer.partId === feed.product.id && offer.available >= 1);
  if (!stock) return { status: "OUT_OF_STOCK", evidence };
  const policy = { approval: "REQUIRED", execution: "BLOCKED" };
  const quote = prepareInternalDraftQuote(stock.partId, [stock.evidenceId, ...evidence], {
    type: "PREPARE_DRAFT_QUOTE", ...policy, quantity: 1, price: { amountMinor: stock.amountMinor, currency: stock.currency },
    deliveryDays: stock.deliveryDays, inventoryCheckedAt: stock.checkedAt,
  }, new Date("2026-12-10T13:00:00Z"));
  return quote && typeof stock.retailer==="string" && stock.retailer.trim() ? {
    status: "INTERNAL_DRAFT", ...policy, quote, product: feed.product.name, fitment: fitment.status,
    vehicle: resolved.vehicle, revision: resolved.revision, available: stock.available,
    vehicleBinding: { vehicle: feed.vehicle, catalog: feed.fitmentCatalog, seller:stock.retailer },
  } : { status: "STOCK_UNVERIFIED", evidence };
}

export function retailerQuoteSnapshot(preview) {
  return JSON.stringify({ quote: preview.quote, vehicleBinding: preview.vehicleBinding });
}
