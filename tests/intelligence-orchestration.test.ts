import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { evaluateCommercialIntelligence } from "../modules/intelligence-orchestration/application/evaluate-intelligence";
import { hasCommercialBenchmarkGate } from "../modules/intelligence-orchestration/domain/benchmark-gate";
import { compareIntelligenceEvaluation, createEvaluationSummary } from "../modules/intelligence-orchestration/domain/comparison";
import type { IntelligenceRepositories } from "../modules/intelligence-orchestration/domain/contracts";
import type { VehicleResolution } from "../modules/vehicle-resolution/domain/contracts";
import { sandboxIntelligenceRepositories } from "../modules/intelligence-orchestration/infrastructure/sandbox-repositories";
import { SANDBOX_PART_ID } from "../modules/enterprise/domain/sandbox-policy";
import { evaluateRepairParts } from "../modules/intelligence-orchestration/application/evaluate-repair-parts";
import { MECHANIC_GENERAL_PROFILES } from "../modules/mechanic-intelligence/domain/assistant-profiles";
import { evaluateServiceShopRepairDemo } from "../modules/intelligence-orchestration/application/service-shop-repair-demo";

test("Service Shop sandbox screens a reported code before showing product fitment", () => {
  const reported = evaluateServiceShopRepairDemo("reported");
  const invalid = evaluateServiceShopRepairDemo("DEMO-RO-104");
  assert.deepEqual(reported.result, { status: "REPAIR_UNCONFIRMED", products: [] });
  assert.deepEqual(invalid, reported);
  const confirmed = evaluateServiceShopRepairDemo("confirmed");
  assert.equal(confirmed.result.status, "EVALUATED");
  assert.deepEqual(confirmed.result.products.map(({ fitment }) => fitment.status), ["SUPPORTED", "CONDITIONAL", "UNKNOWN", "INCOMPATIBLE"]);
  for (const [trim, status] of [["Base", "INCOMPATIBLE"], ["Touring", "SUPPORTED"], ["Unknown input", "CONDITIONAL"]]) {
    assert.equal(evaluateServiceShopRepairDemo("confirmed", trim).result.products[1]?.fitment.status, status);
  }
});
import { applyVehicleReasoning, prepareVehicleReasoning } from "../modules/intelligence-orchestration/application/reason-about-vehicle";

test("reasoned inquiries retrieve only matching diagnostic families and keep configuration limits", () => {
  const context = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;
  const note = "My car has a growl which changes in a tight turn.";
  const result = prepareVehicleReasoning([note], context);
  assert.ok(result.input);
  const proposal = { systems: ["wheels-tires"], next: "CHECK" };
  const generic = applyVehicleReasoning(result.guidance, proposal);
  assert.equal(generic?.title, "Narrow down the reported problem");
  const grounded = applyVehicleReasoning(result.guidance, proposal, result.input.observations);
  assert.match(grounded?.title ?? "", /growling near a wheel/);
  assert.match(grounded?.detail ?? "", /wheel-end bearing/);
  assert.match(grounded?.detail ?? "", /tire or wheel assembly/i);
  assert.ok(grounded?.sources.some(({ label }) => /bearing/i.test(label)));
  assert.equal(grounded?.showParts, undefined);
  const wrongSystem = applyVehicleReasoning(result.guidance, { ...proposal, systems: ["starting-charging"] }, [note]);
  assert.equal(wrongSystem?.title, "Narrow down the reported problem");
  const negated = applyVehicleReasoning(result.guidance, proposal, ["The car no longer growls in a turn."]);
  assert.equal(negated?.title, "Narrow down the reported problem");
  const revised = applyVehicleReasoning(result.guidance, proposal, [note, "Correction: I no longer hear that growl."]);
  assert.equal(revised?.title, "Narrow down the reported problem");
  const inlineCorrection = applyVehicleReasoning(result.guidance, proposal, [`${note} Correction: the growl is gone.`]);
  assert.equal(inlineCorrection?.title, "Narrow down the reported problem");

  const transaxle = prepareVehicleReasoning(["My car growl stays at the same speed in another gear."], context);
  assert.ok(transaxle.input);
  const scoped = applyVehicleReasoning(transaxle.guidance, { ...proposal, systems: ["driveline"] }, transaxle.input.observations);
  assert.match(scoped?.title ?? "", /confirm the vehicle configuration/i);
  assert.equal(scoped?.nextChecks, undefined);
  const manual = { architectures: ["GASOLINE", "HYBRID", "PLUG_IN_HYBRID"], transmission: "MANUAL_FRICTION_CLUTCH" } as const;
  const driveline = { ...proposal, systems: ["driveline"] };
  const compatible = applyVehicleReasoning(transaxle.guidance, driveline, transaxle.input.observations, manual);
  assert.match(compatible?.title ?? "", /manual transaxle/);
  assert.match(compatible?.nextChecks?.[0] ?? "", /share a housing/);
  assert.ok(compatible?.sources.some(({ label }) => /vPIC/.test(label)));
  const cvt = applyVehicleReasoning(transaxle.guidance, driveline, transaxle.input.observations, { ...manual, transmission: "OTHER" });
  assert.equal(cvt?.title, "Narrow down the reported problem");
  const modified = applyVehicleReasoning(transaxle.guidance, driveline, [...transaxle.input.observations, "The transmission was swapped."], manual);
  assert.equal(modified?.question, "Which transmission is fitted?");
  assert.equal(prepareVehicleReasoning(["My brakes barely work.", note], context).input, null);
});

test("repair-to-parts requires a confirmed finding and classifies only authorized fitment evidence", () => {
  const context = { profile: MECHANIC_GENERAL_PROFILES.PARTS_RETAILER, intent: "FITMENT", grants: ["CHECK_FITMENT", "FIND_PART"] } as const;
  const application = { make: "Honda", model: "Civic", yearStart: 2018, yearEnd: 2018, evidenceReference: "tenant-approved-application" };
  const input = {
    operationId: "replace-door-lock-actuator", safety: "UNDETERMINED",
    vehicle: { make: "Honda", model: "Civic", year: 2018 },
    products: [
      { reference: "known", componentCategory: "door-lock-actuator", applications: [application] },
      { reference: "conditional", componentCategory: "door-lock-actuator", applications: [{ ...application, requiredVariant: "EX" }] },
      { reference: "unverified", componentCategory: "door-lock-actuator", applications: [{ ...application, evidenceReference: "" }] },
      { reference: "unrelated", componentCategory: "exhaust-sealing", applications: [application] },
    ],
  } as const;
  assert.deepEqual(evaluateRepairParts(input, context), { status: "REPAIR_UNCONFIRMED", products: [] });
  const verified = { ...input, verifiedFindingReference: "shop-documented-actuator-test" };
  assert.equal(evaluateRepairParts({ ...verified, safety: "IMMEDIATE" }, context).status, "SAFETY_FIRST");
  assert.equal(evaluateRepairParts(verified, { ...context, grants: ["FIND_PART"] }).status, "NOT_AUTHORIZED");
  const result = evaluateRepairParts(verified, context);
  assert.deepEqual(result.products.map(({ reference, fitment }) => [reference, fitment.status]),
    [["known", "SUPPORTED"], ["conditional", "CONDITIONAL"], ["unverified", "UNKNOWN"]]);
});

const vehicle = { makeId: "make-1", makeName: "Example Motors", makeSlug: "example", modelId: "model-1", modelName: "Apex", modelSlug: "apex", year: 2025, variant: "V8", match: "EXACT" as const };
const resolution: VehicleResolution = { contractVersion: "1.0.0", mode: "MODEL", status: "RESOLVED", vin: null, candidate: vehicle, candidates: [vehicle], unresolvedAttributes: [], evidence: [{ id: "vehicle-source", provider: "Synthetic catalog", providerVersion: "1", kind: "CATALOG", usageRights: "PERMITTED_PUBLIC" }] };
const maintenanceEvidence = { id: "maintenance-source", sourceType: "OEM" as const, sourceName: "Synthetic schedule", sourceUrl: null, usageRights: "PERMITTED" as const, verificationStatus: "VERIFIED" as const, capturedAt: new Date("2026-01-01T00:00:00Z") };

function repositories(): IntelligenceRepositories {
  return {
    maintenanceRules: async () => [{ id: "oil", serviceName: "Oil service", description: "Documented interval", intervalMiles: 10_000, intervalMonths: null, priority: "REQUIRED", evidence: maintenanceEvidence, relatedPartTypeIds: ["oil-filter"] }],
    mechanicRecommendations: async () => { throw new Error("mechanic knowledge must not run before its benchmark gate"); },
    fitmentPart: async () => ({ id: "part-1", name: "Filter", partNumber: "EX-1", assertions: [{ id: "fit-1", outcome: "COMPATIBLE", makeId: vehicle.makeId, modelId: vehicle.modelId, yearStart: 2024, yearEnd: 2026, variant: "V8", engine: null, transmission: null, drivetrain: null, confidence: "VERIFIED", source: "Synthetic catalog" }] }),
  };
}

test("commercial gates require both action and abstention benchmark coverage", () => {
  assert.equal(hasCommercialBenchmarkGate("SERVICE"), true);
  assert.equal(hasCommercialBenchmarkGate("PARTS"), true);
  assert.equal(hasCommercialBenchmarkGate("MECHANIC"), false);
});

test("service orchestration resolves deterministic maintenance with evidence", async () => {
  const result = await evaluateCommercialIntelligence({ request: { product: "SERVICE", vehicle: { mode: "MODEL", make: "Example Motors", model: "Apex" }, mileage: 20_000 }, resolution, repositories: repositories() });
  assert.equal("error" in result, false);
  if (!("error" in result)) {
    assert.equal(result.disposition, "ABSTAIN");
    assert.deepEqual(result.codes, ["MAINTENANCE_SCHEDULE_ONLY"]);
    assert.equal(result.evidence.some((item) => item.id === maintenanceEvidence.id), true);
  }
});

test("maintenance with unknown commercial usage rights is withheld", async () => {
  const restricted = repositories();
  restricted.maintenanceRules = async () => [{ id: "restricted", serviceName: "Restricted schedule", description: null, intervalMiles: 10_000, intervalMonths: null, priority: "REQUIRED", evidence: { ...maintenanceEvidence, usageRights: "UNKNOWN" }, relatedPartTypeIds: [] }];
  const result = await evaluateCommercialIntelligence({ request: { product: "SERVICE", vehicle: { mode: "MODEL", make: "Example Motors", model: "Apex" }, mileage: 20_000 }, resolution, repositories: restricted });
  assert.equal("error" in result, false);
  if (!("error" in result)) assert.deepEqual(result.codes, ["INSUFFICIENT_MAINTENANCE_KNOWLEDGE"]);
});

test("mechanic evaluation abstains before unvalidated knowledge executes", async () => {
  const result = await evaluateCommercialIntelligence({ request: { product: "MECHANIC", vehicle: { mode: "MODEL", make: "Example Motors", model: "Apex" }, symptoms: [{ code: "NOISE", description: "Noise", reportedBy: "OWNER", observedAt: null, mileage: 20_000 }] }, resolution, repositories: repositories() });
  assert.equal("error" in result, false);
  if (!("error" in result)) {
    assert.equal(result.disposition, "ABSTAIN");
    assert.deepEqual(result.codes, ["BENCHMARK_GATE_NOT_MET"]);
  }
});

test("parts orchestration reuses verified four-state fitment", async () => {
  const result = await evaluateCommercialIntelligence({ request: { product: "PARTS", vehicle: { mode: "MODEL", make: "Example Motors", model: "Apex" }, partId: "part-1" }, resolution, repositories: repositories() });
  assert.equal("error" in result, false);
  if (!("error" in result)) assert.equal(result.fitment?.status, "VERIFIED_COMPATIBLE");
});

test("sandbox repositories expose only the documented synthetic part", async () => {
  assert.equal(await sandboxIntelligenceRepositories.fitmentPart("00000000-0000-4000-8000-000000000099", vehicle), null);
  assert.equal((await sandboxIntelligenceRepositories.fitmentPart(SANDBOX_PART_ID, vehicle))?.id, SANDBOX_PART_ID);
});

test("comparison and downloadable summary keep measured differences explicit", async () => {
  const result = await evaluateCommercialIntelligence({ request: { product: "SERVICE", vehicle: { mode: "MODEL", make: "Example Motors", model: "Apex" }, mileage: 20_000 }, resolution, repositories: repositories() });
  assert.equal("error" in result, false);
  if ("error" in result) return;
  const baseline = { label: "Existing system", codes: ["MAINTENANCE_SCHEDULE_ONLY", "UNSUPPORTED_EXTRA"], evidenceIds: [maintenanceEvidence.id] };
  const comparison = compareIntelligenceEvaluation(result, baseline);
  assert.deepEqual(comparison.missingCodes, ["UNSUPPORTED_EXTRA"]);
  assert.equal(comparison.evidenceCoverage, 1);
  assert.match(createEvaluationSummary(result, baseline).disclosure, /not a mechanical diagnosis/i);
});

test("enterprise evaluation route shares the commercial gateway and vehicle resolver", () => {
  const source = readFileSync(resolve("app/api/v1/intelligence/evaluate/route.ts"), "utf8");
  assert.match(source, /authorizeEnterpriseRoute/);
  assert.match(source, /resolveVehicle/);
  assert.match(source, /evaluateCommercialIntelligence/);
  assert.doesNotMatch(source, /from ["']@\/lib\/prisma["']/);
});
