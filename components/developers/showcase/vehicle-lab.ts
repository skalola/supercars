import { resolveReportedCheckOutcomes } from "@/modules/mechanic-intelligence/domain/diagnostic-check-progression";
import { automotiveDemoRecords } from "@/modules/demand-recovery/domain/automotive-demo";
import { evaluateSolutionFitment } from "@/modules/demand-recovery/domain/parts-fitment";
import { validateDatasetImport } from "@/modules/demand-recovery/domain/dataset-import";
import { PARTNER_IMPORT_VERSION } from "@/modules/demand-recovery/domain/partner-import";
import { fresh } from "@/modules/demand-recovery/domain/recovery-case-planner";

const clock = new Date("2026-12-05T12:00:00Z");
const records = automotiveDemoRecords(clock);
const vehicle = { make: "Ferrari", model: "458 Italia", year: 2014 };
const catalog = records.filter((r) => "model" in r);
const brake = catalog.find((r) => r.productReference === "DEMO-458-PAD-A" && r.model === vehicle.model)!;
const equipment = "demonstration brake package A";
const alternativeEquipment = "demonstration brake package B";

export const brakeWalkthroughAlternative = {
  configuration: alternativeEquipment,
  status: evaluateSolutionFitment([brake], vehicle, alternativeEquipment).status,
};

export const brakeWalkthroughFields = [
  { label: "Vehicle", source: `${vehicle.year} ${vehicle.make} ${vehicle.model}`, rule: `${brake.yearStart} ${brake.make} ${brake.model}` },
  { label: "Component", source: "front brake pads", rule: brake.component },
  {
    label: "Brake package",
    source: equipment,
    rule: ("requiredConfiguration" in brake ? brake.requiredConfiguration : undefined) ?? "",
  },
];

export const components = [
  "Brake pads",
  "OEM air filter",
  "Exhaust",
  "Suspension",
  "Wheels and tires",
] as const;
export type LabComponent = (typeof components)[number];
const names: Record<LabComponent, string> = {
  "Brake pads": "front brake pads",
  "OEM air filter": "engine air filter",
  Exhaust: "exhaust",
  Suspension: "suspension",
  "Wheels and tires": "wheels and tires",
};

export function componentStudy(component: LabComponent, configured: boolean | "other") {
  const rows = catalog.filter((r) => r.model === vehicle.model && r.component === names[component]);
  return rows.map((r) => ({
    reference: r.productReference,
    result: evaluateSolutionFitment(
      [r],
      vehicle,
      configured === "other" ? "unlisted equipment" : configured ? equipment : undefined,
    ),
  }));
}

export function verificationStudies() {
  function check(input: Record<string, unknown>[]) {
    const result = validateDatasetImport({ version: PARTNER_IMPORT_VERSION, records: input });
    return result.valid ? "Accepted" : result.issues.map((i) => i.message).join(" ");
  }
  const conflicting = {
    ...brake,
    externalId: "fixture-opposing-application",
    evidenceReference: "fixture-opposing-record",
    fitmentDecision: "EXCLUDED",
  };
  const conflict = evaluateSolutionFitment([brake, conflicting], vehicle, equipment);
  const missing = { ...brake, evidenceReference: "" };
  const stock = records.find((r) => r.kind === "INVENTORY" && r.productReference === "DEMO-458-PLUG")!;
  const checkedAt = "checkedAt" in stock ? stock.checkedAt : "";
  const ratings = [
    { id: "bench-motor-rating", outcome: "12 V", revisesPrior: false },
    { id: "bench-motor-rating", outcome: "24 V", revisesPrior: false },
  ];
  return [
    {
      label: "Conflicting claims",
      claim: "This pad both fits and is explicitly excluded.",
      tool: "Application comparison",
      inputs: [brake.externalId, conflicting.externalId],
      outcome: conflict.status,
      detail:
        "Opposing application decisions match the same configuration. The system cannot select a supported part.",
      evidence: conflict.evidence,
    },
    {
      label: "Conflicting specifications",
      claim: "Two records give different ratings for the same bench motor.",
      tool: "Reported outcome reconciliation",
      inputs: ratings.map((r, i) => "Synthetic record " + (i + 1) + " · " + r.outcome),
      outcome: resolveReportedCheckOutcomes(ratings).get("bench-motor-rating")!,
      detail:
        "Neither report revises the other. The rating stays unresolved until an applicable source distinguishes them.",
      evidence: ["Fixture specification sheet A", "Fixture specification sheet B"],
    },
    {
      label: "Unsupported fit",
      claim: "An exhaust assembly matches this vehicle.",
      tool: "Fitment evaluation",
      inputs: ["Ferrari 458 Italia", "No exhaust row in this edition"],
      outcome: evaluateSolutionFitment([], vehicle).status,
      detail: "A model match alone supplies no component application.",
      evidence: [],
    },
    {
      label: "Duplicate record",
      claim: "Two identical rows are independent records.",
      tool: "Dataset import validation",
      inputs: [brake.externalId, brake.externalId],
      outcome: check([brake, brake]),
      detail: "The second row reuses the same source identifier. This input cannot be imported.",
      evidence: [brake.evidenceReference],
    },
    {
      label: "Outdated stock",
      claim: "This stock count can be quoted today.",
      tool: "Inventory freshness policy",
      inputs: [stock.externalId, String(checkedAt)],
      outcome: fresh(checkedAt, clock) ? "CURRENT" : "STALE",
      detail: "The stock snapshot is 48 hours old at the fixture clock. The policy allows 24 hours.",
      evidence: [stock.externalId],
    },
    {
      label: "Missing evidence",
      claim: "An application can be admitted without a source.",
      tool: "Dataset import validation",
      inputs: [missing.externalId, "Empty evidence reference"],
      outcome: check([missing]),
      detail: "Supply a traceable application record before using this claim.",
      evidence: [],
    },
  ];
}
