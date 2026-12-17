import { resolveVehicle } from "../../modules/vehicle-resolution/application/resolve-vehicle.ts";
import { evaluateMaintenanceTiming } from "../../modules/intelligence-orchestration/domain/maintenance-timing.ts";
import { prepareInternalDraftQuote } from "../../modules/demand-recovery/domain/internal-draft-quote.ts";
import { evaluateFitment } from "../../scripts/vehicle-configuration/fitment.mjs";
import { currentConfiguration, importConfiguration, reviseConfiguration } from "../../scripts/vehicle-configuration/configuration.mjs";
import { configurationEvidenceBinding, configurationGraphDigest, configurationImpact,
  evaluateConfigurationRevalidation } from "../../scripts/vehicle-configuration/impact.mjs";
import { resolveJobRequirements } from "../../scripts/vehicle-configuration/jobs.mjs";

const stockCheckedAt = "2026-12-10T12:00:00Z";
const stock = [
  { retailer: "Trackside Supply", partId: "sample-pad-kit", available: 2, evidenceId: "sample-stock-record",
    amountMinor: 7200, currency: "USD", deliveryDays: 2 },
  { retailer: "Second Sample Retailer", partId: "sample-pad-kit", available: 0, evidenceId: "sample-out-of-stock" },
];

const vehicleId = "sandbox-vehicle";
export const retailerSampleVin = "TESTV1N0000000001";
const vin = retailerSampleVin;
const catalogEvidence = { id: "sample-catalog", kind: "CATALOG", provider: "Sandbox fixture", providerVersion: "1", usageRights: "PERMITTED_PUBLIC" };
const catalog = {
  evidence: catalogEvidence,
  async findCandidates() {
    return [{ makeId: "sample-make", makeName: "Example Motors", makeSlug: "example", modelId: "sample-model",
      modelName: "Touring", modelSlug: "touring" }];
  },
};
const decodedIdentity = { make: "Example Motors", model: "Touring", year: 2020, variant: "Sport",
  factoryAttributes: { source: "NHTSA_VPIC", engine: "2.0L", transmission: "6-speed manual", drivetrain: "RWD" } };
const slots = [
  { shop: "West Lane Garage", jobId: "sample-pad-service", startsAt: "2026-12-17T15:00:00Z", available: true },
  { shop: "West Lane Garage", jobId: "sample-pad-service", startsAt: "2026-12-17T17:00:00Z", available: false },
  { shop: "Sample Oil Center", jobId: "sample-oil-service", startsAt: "2026-12-17T15:00:00Z", available: true },
];
export const shopJob = { id: "sample-pad-service", revision: 1, kind: "CONFIRMED_REPAIR" };
export const shopAuthority = { id: "sample-job-source", revision: "1" };
const shopConfirmation = {
  id: "sample-professional-confirmation", kind: "REPAIR_CONFIRMATION", status: "CONFIRMED", vehicleId,
  configurationRevision: 2, installationId: "sample-installation", jobId: shopJob.id, jobRevision: shopJob.revision,
};
const shopDefinition = { ...shopJob, status: "PUBLISHED", authority: shopAuthority,
  assembly: { slot: "front.brake", catalogId: "sample-caliper" }, prerequisiteIds: [],
  requirements: [{ id: "pad-kit-line", itemId: "sample-pad-kit", category: "PART",
    necessity: "REQUIRED", quantity: { value: 1, unit: "set" }, prerequisiteIds: [] }],
};
export const shopMaintenanceId = "sample-oil-service";
const shopMaintenance = { serviceName: "Sample oil service", intervalMiles: 5000, intervalMonths: 12,
  mileage: 32000, serviceRecords: [{ mileage: 26000, serviceDate: "2026-05-01", description: "[Sample oil service]" }] };
const source = { id: "sample-applications", revision: 1, status: "PUBLISHED", uses: ["FITMENT"] };
const configuration = { vehicleId, revision: 2, installed: [
  { slot: "front.brake", status: "REVIEWED", part: { catalogId: "sample-caliper" } },
] };

function application(current = configuration, sources = [source], applications = supplierApplications) {
  return evaluateFitment({
    partId: "sample-pad-kit", position: "front.brake", configuration: current,
    assertions: applications,
    sources,
  });
}

const supplierApplications = [{ id: "sample-direct", kind: "FITMENT", decision: "DIRECT", partId: "sample-pad-kit",
      position: "front.brake", vehicleId, configurationRevision: 2, sourceId: source.id, sourceRevision: 1,
      requirements: [{ kind: "COMPANION", position: "front.brake", partId: "sample-caliper" }] }];

export const supplierSupersession = { id: "sample-supersession", kind: "SUPERSESSION",
  fromPartId: "sample-legacy-pad-kit", partId: "sample-successor-kit", position: "front.brake",
  sourceId: source.id, sourceRevision: source.revision };

export const mockFeeds = {
  automaker: {
    nominal: { vin, identity: decodedIdentity },
    incomplete: { vin, identity: { ...decodedIdentity, variant: null, factoryAttributes: { source: "NHTSA_VPIC" } } },
  },
  supplier: {
    nominal: { sources: [source], applications: supplierApplications },
    withdrawn: { sources: [{ ...source, status: "WITHDRAWN" }], applications: supplierApplications },
    incompatible: { sources: [source], applications: [{ ...supplierApplications[0], decision: "EXCLUDED", requirements: [] }] },
  },
  retailer: {
    nominal: { stockCheckedAt, offers: stock,
      vehicles: [{ vin, identity: decodedIdentity, configuration, evidenceId: "retailer-reviewed-installation-v2" }],
      fitmentCatalog: { sources: [source], assertions: supplierApplications },
      product: { id: "sample-pad-kit", name: "Front brake pad kit", unit: "set" } },
    soldOut: { stockCheckedAt, offers: stock.map(offer => ({ ...offer, available: 0 })) },
  },
  shop: {
    nominal: { slots, definition: shopDefinition, confirmation: shopConfirmation, maintenance: shopMaintenance },
    taken: { slots: slots.map(slot => ({ ...slot, available: false })), definition: shopDefinition,
      confirmation: shopConfirmation, maintenance: shopMaintenance },
  },
};

export const clients = {
  automaker: { name: "Example Motors · Owner Portal", action: "Resolve sample VIN", operation: "resolve_vehicle",
    resource: "VEHICLE_RESOLUTION", scope: "vehicle:resolve", accent: "#a5c6ed",
    async run(feed = mockFeeds.automaker.nominal) {
      const vinProvider = { async decode(requested) {
        if (feed.vin !== requested) return { ok: false, reason: "NO_MATCH" };
        return { ok: true, identity: feed.identity, evidence: { ...catalogEvidence, id: "sample-decode", kind: "VIN_DECODE" }, record: null };
      } };
      const { resolution } = await resolveVehicle({ request: { mode: "VIN", vin }, catalog, vinProvider });
      const missing = resolution.status === "RESOLVED" ? [
        ...(!resolution.candidate?.variant ? ["trim"] : []),
        ...["engine", "transmission", "drivetrain"].filter(field => !resolution.factoryAttributes?.[field]),
      ] : [];
      return { status: missing.length ? "CONFIGURATION_INCOMPLETE" : resolution.status,
        ...(missing.length && { missing }), trim: resolution.candidate?.variant,
        factory: resolution.factoryAttributes && { ...resolution.factoryAttributes, source: "MOCK_AUTOMAKER" },
        ...(feed.revision && { buildRevision: feed.revision }),
        currentInstalledEquipment: "UNKNOWN", evidence: resolution.evidence.map(({ id }) => id) };
    } },
  supplier: { name: "Precision Components · Catalog Desk", action: "Look up sample application", operation: "lookup_application",
    resource: "FITMENT_EVALUATION", scope: "fitment:evaluate", accent: "#f5be80",
    run(feed = mockFeeds.supplier.nominal) {
      const result = application(configuration, feed.sources, feed.applications);
      return result.status === "VERIFIED_DIRECT_FIT" ? { ...result, companion: configuration.installed[0].part.catalogId } : result;
    } },
  retailer: { name: "Trackside Supply · Parts Desk", action: "Find sample front brake pads", operation: "find_parts",
    resource: "PARTS_ENQUIRY_EXECUTION", scope: "parts:enquiry:execute", accent: "#a4d2a2",
    run(feed = mockFeeds.retailer.nominal) {
      const fitment = application();
      const product = feed.product;
      return { status: product ? fitment.status : "UNKNOWN", items: fitment.status === "VERIFIED_DIRECT_FIT" && product
        ? [{ ...product, quantity: 1 }] : [],
      configurationRevision: fitment.configurationRevision, sourceRevisions: fitment.sourceRevisions };
    } },
  shop: { name: "West Lane Garage · Service Desk", action: "Preview sample maintenance", operation: "preview_maintenance",
    resource: "MAINTENANCE_INTELLIGENCE", scope: "maintenance:read", accent: "#d2b7ec",
    run(feed = mockFeeds.shop.nominal) {
      const maintenance = feed.maintenance;
      if (!maintenance) return { status: "SCHEDULE_UNAVAILABLE" };
      const { serviceName, mileage, serviceRecords } = maintenance;
      return { serviceName, ...evaluateMaintenanceTiming(maintenance, {
        mileage, serviceRecords,
        now: new Date("2026-12-10T12:00:00Z"),
      }) };
    } },
};

const journal = reviseConfiguration(importConfiguration({
  vehicle: { id: vehicleId, modelId: "sample-model", year: 2020, trim: "Sport", engine: "2.0L" },
}), {
  expectedRevision: 1,
  change: { kind: "RECORD_INSTALLATION", id: "sample-installation", slot: "front.brake",
    effectiveAt: "2026-01-01", evidenceId: "sample-install-review", part: { catalogId: "sample-caliper" } },
});
const installed = currentConfiguration(journal);

export const followups = {
  automaker: { action: "Compare factory and installed configuration", operation: "read_configuration",
    resource: "OWNER_DATA", scope: "vehicle-owner:read",
    run() {
      return { status: "CONFIGURATION_RECORDED", revision: installed.revision,
        factory: installed.factory, installed: installed.installed };
    } },
  supplier: { action: "Check fitment with disputed equipment", operation: "check_conditional_fit",
    run(feed = mockFeeds.supplier.nominal) {
      return application({ ...configuration, installed: [{ ...configuration.installed[0], status: "DISPUTED" }] },
        feed.sources, feed.applications);
    } },
  retailer: { action: "Check local retailer availability", operation: "find_retailer",
    run(feed = mockFeeds.retailer.nominal) {
      const fitment = application();
      const available = fitment.status === "VERIFIED_DIRECT_FIT"
        ? feed.offers.filter(offer => offer.partId === "sample-pad-kit" && offer.available > 0)
          .map(({ retailer, partId, available, evidenceId, deliveryDays }) => ({ retailer, partId, available, evidenceId, deliveryDays })) : [];
      return { status: available.length ? "AVAILABLE_IN_SAMPLE_STOCK" : "AVAILABILITY_UNRESOLVED",
        soldOut: feed.offers.length>0 && feed.offers.every(o=>o.available===0), asOf: feed.stockCheckedAt, offers: available, configurationRevision: fitment.configurationRevision };
    } },
  shop: { action: "Preview requirements for a confirmed job", operation: "preview_job_requirements",
    resource: "MECHANIC_INTELLIGENCE", scope: "mechanic:read",
    run(feed = mockFeeds.shop.nominal) {
      const { definition, confirmation } = feed;
      return resolveJobRequirements({
        configuration: installed, expectedConfigurationRevision: installed.revision,
        request: { jobId: shopJob.id, revision: definition?.revision ?? shopJob.revision,
          kind: shopJob.kind, confirmationId: confirmation?.id },
        definitions: definition ? [definition] : [],
        authorities: [{ ...shopAuthority, status: "ACTIVE", authorizedUses: ["JOB_REQUIREMENTS"] }],
        evidence: confirmation ? [confirmation] : [],
      });
    } },
};

export const handoffs = {
  automaker: {
    action: "Check the factory maintenance schedule", operation: "read_factory_schedule",
    resource: "MAINTENANCE_INTELLIGENCE", scope: "maintenance:read",
    run() {
      const rule = { modelId: "sample-model", year: 2020, engine: "2.0L", serviceName: "Sample oil service",
        intervalMiles: 5000, intervalMonths: 12, evidenceId: "sample-factory-schedule-v1" };
      const { modelId, year, engine } = installed.factory;
      if (rule.modelId !== modelId || rule.year !== year || rule.engine !== engine) return { status: "SCHEDULE_UNRESOLVED" };
      return { ...evaluateMaintenanceTiming(rule, { serviceRecords: [], now: new Date(stockCheckedAt) }),
        configuration: "FACTORY", serviceName: rule.serviceName, evidenceId: rule.evidenceId };
    },
  },
  supplier: {
    action: "Find a catalog successor", operation: "nominate_successor",
    run(feed = { applications: [supplierSupersession], sources: [source] }) {
      const { partId, position, fromPartId: previousPartId } = supplierSupersession;
      const fitment = evaluateFitment({ partId, previousPartId, position, configuration,
        assertions: feed.applications, sources: feed.sources });
      return { ...fitment, partId, previousPartId };
    },
  },
  retailer: {
    action: "Preview an internal parts quote", operation: "preview_parts_quote",
    run(feed = mockFeeds.retailer.nominal) {
      const fitment = application();
      const offer = feed.offers.find(row => row.partId === "sample-pad-kit" && row.available >= 1);
      const policy = { approval: "REQUIRED", execution: "BLOCKED" };
      if (fitment.status !== "VERIFIED_DIRECT_FIT" || !offer) return { status: "QUOTE_UNRESOLVED", ...policy };
      const quote = prepareInternalDraftQuote(offer.partId, [offer.evidenceId, ...fitment.evidence.map(row => row.id)], {
        type: "PREPARE_DRAFT_QUOTE", ...policy, quantity: 1, price: { amountMinor: offer.amountMinor, currency: offer.currency },
        deliveryDays: offer.deliveryDays, inventoryCheckedAt: offer.checkedAt ?? feed.stockCheckedAt,
      }, new Date("2026-12-10T13:00:00Z"));
      return quote ? { status: "INTERNAL_DRAFT", ...policy, quote } : { status: "QUOTE_UNRESOLVED", ...policy };
    },
  },
  shop: {
    action: "Preview a shop and appointment slot", operation: "preview_booking",
    resource: "MECHANIC_INTELLIGENCE", scope: "mechanic:read",
    run(feed = mockFeeds.shop.nominal) {
      const job = followups.shop.run(feed);
      const policy = { approval: "REQUIRED", execution: "BLOCKED" };
      const options = job.status === "RESOLVED" ? feed.slots.filter(slot => slot.jobId === job.job.id && slot.available)
        .map(({ shop, startsAt }) => ({ shop, startsAt })) : [];
      return { status: options.length === 1 ? "BOOKING_PREVIEW" : "AVAILABILITY_UNRESOLVED", ...policy,
        jobId: job.job?.id, jobRevision: job.job?.revision, configurationRevision: job.configurationRevision,
        confirmationId: job.status === "RESOLVED" ? feed.confirmation.id : undefined, options };
    },
  },
};

export const reviews = {
  automaker: {
    action: "Review a configuration rollback", operation: "review_configuration_rollback",
    resource: "OWNER_DATA", scope: "vehicle-owner:read",
    run() {
      const preview = currentConfiguration(reviseConfiguration(journal, {
        expectedRevision: installed.revision,
        change: { kind: "ROLLBACK", revision: 1, evidenceId: "sample-rollback-review" },
      }));
      return { status: "ROLLBACK_PREVIEW", currentRevision: installed.revision,
        previewRevision: preview.revision, restoredFrom: 1, factory: preview.factory, installed: preview.installed };
    },
  },
  supplier: {
    action: "Recheck a withdrawn fitment source", operation: "recheck_withdrawn_fitment",
    run(feed = mockFeeds.supplier.nominal) {
      return application(configuration, feed.sources.map(row => ({ ...row, status: "WITHDRAWN" })), feed.applications);
    },
  },
};

const brakeGraph = {
  nodes: [
    { id: "front.brake", kind: "COMPONENT" },
    { id: "cabin.filter", kind: "COMPONENT" },
    { id: "pad-application", kind: "FITMENT" },
  ],
  edges: [{ from: "front.brake", to: "pad-application" }],
  slotBindings: { "front.brake": "front.brake", "cabin.filter": "cabin.filter" },
};
const graphDigest = configurationGraphDigest(brakeGraph);
const baselineFitment = application(installed);
const unrelated = currentConfiguration(reviseConfiguration(journal, {
  expectedRevision: installed.revision,
  change: { kind: "RECORD_INSTALLATION", id: "sample-filter-installation", slot: "cabin.filter",
    effectiveAt: "2026-02-01", evidenceId: "sample-filter-review", part: { catalogId: "sample-filter" } },
}));
const disputed = currentConfiguration(reviseConfiguration(journal, {
  expectedRevision: installed.revision,
  change: { kind: "DISPUTE", targetId: "sample-installation", evidenceId: "sample-caliper-dispute" },
}));

export const evidenceReviews = Object.fromEntries(Object.keys(clients).map(id => {
  const scope = { ownerId: `sandbox-${id}`, vehicleId, slots: ["front.brake"],
    dependencyNodes: ["pad-application"], graphDigest };
  const binding = configurationEvidenceBinding(installed, scope);
  return [id, {
    action: "Test whether prior fitment evidence still applies", operation: "review_evidence_reuse",
    resource: "FITMENT_EVALUATION", scope: "fitment:evaluate",
    run() {
      const cases = [
        { name: "UNRELATED_INSTALLATION", current: unrelated, currentSource: source },
        { name: "DISPUTED_BRAKE_INSTALLATION", current: disputed, currentSource: source },
        { name: "WITHDRAWN_SOURCE", current: unrelated, currentSource: { ...source, status: "WITHDRAWN" } },
      ];
      return {
        verifiedAtRevision: installed.revision,
        cases: cases.map(({ name, current, currentSource }) => {
          const verdict = evaluateConfigurationRevalidation(binding, current, scope,
            configurationImpact(installed, current, brakeGraph));
          const usableSource = currentSource.status === "PUBLISHED" && currentSource.uses.includes("FITMENT") &&
            baselineFitment.sourceRevisions.some(row => row.id === currentSource.id && row.revision === currentSource.revision);
          const decision = !usableSource ? { status: "REVALIDATION_REQUIRED", reason: "SOURCE_UNAVAILABLE" } : verdict;
          return { name, revision: current.revision, ...decision,
            ...(decision.status === "REUSABLE" && baselineFitment.status === "VERIFIED_DIRECT_FIT" && {
              reusedFinding: { partId: "sample-pad-kit", status: baselineFitment.status, sources: baselineFitment.sourceRevisions },
            }) };
        }),
      };
    },
  }];
}));
