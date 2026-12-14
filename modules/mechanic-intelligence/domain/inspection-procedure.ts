import { z } from "zod";
import { verifyProcedureSequence, type ProcedureExecutionEvidence, type VerifiedProcedureDefinition }
  from "./verified-procedure-sequence";
import type { FastenerSourceRevision, SpecificationGrant } from "./verified-fastener-specification";

const govInfo = "https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol6";
export const pedalReserveInspectionSource = {
  id: "49-cfr-570.5-c",
  revision: "2025-10-01",
  href: `${govInfo}/pdf/CFR-2025-title49-vol6-sec570-5.pdf`,
  scopeHref: `${govInfo}/xhtml/CFR-2025-title49-vol6-part570.html`,
  rights: "US_GOVERNMENT_REGULATORY_TEXT",
  rightsHref: "https://uscode.house.gov/us/usc/t17/s105/",
  sha256: "1e91c5754a9b4f5ca0d6a0640c19ce0ffd4d1ef1345a4e28c5c46492f75f7bde",
} as const;
const source = pedalReserveInspectionSource;
const grants: readonly SpecificationGrant[] = [
  { use: "INTERNAL_RESEARCH" }, { use: "NONCOMMERCIAL_EVALUATION" },
];
const applicability = z.strictObject({
  kind: z.enum(["MOTOR_VEHICLE", "MOTORCYCLE", "TRAILER", "UNKNOWN"]),
  gvwrLb: z.number().positive(),
  brakes: z.enum(["POWER_ASSISTED", "OTHER", "CENTRAL_HYDRAULIC_FULL_POWER", "UNKNOWN"]),
  designTravel: z.enum(["AT_MOST_80_PERCENT", "OVER_80_PERCENT", "UNKNOWN"]),
});
const distance = z.strictObject({
  value: z.number().nonnegative(),
  unit: z.enum(["in", "mm"]),
  travelStopId: z.string().trim().min(1),
});
const observations = {
  applicability,
  conditions: z.strictObject({ engineRunning: z.boolean().optional() }),
  free: distance,
  depressed: distance.extend({
    appliedForceLbf: z.number().positive(),
  }),
};

type ProcedureInput = Parameters<typeof verifyProcedureSequence>[0];
type InspectionInput = Pick<ProcedureInput, "execution" | "currentConfiguration" | "context" | "now"> & {
  evidence: readonly (ProcedureExecutionEvidence & { observation?: unknown })[];
};
export const pedalReserveInspectionId = { procedureId: source.id, procedureRevision: source.revision } as const;

function pointer(locator: string) {
  return { locator, sha256: source.sha256 };
}

/** Compare one reviewed, recorded inspection with the pinned federal reference.
 * The result does not authorize work, certify the vehicle, or determine State adoption. */
export function assessPedalReserveInspection(input: InspectionInput) {
  const { execution, currentConfiguration, evidence, context, now } = input;
  const definition: VerifiedProcedureDefinition = {
    id: source.id, revision: source.revision, state: "PUBLISHED", separatelyReviewed: true,
    applicability: currentConfiguration, grants,
    source: { id: source.id, revision: source.revision, evidence: pointer("49 CFR 570.5(c)–(c)(1)") },
    steps: [
      { id: "applicability", phase: "PRECONDITION", dependsOn: [], evidence: pointer("49 CFR 570.3 and 570.5(c)(1)") },
      { id: "conditions", phase: "SAFETY", dependsOn: ["applicability"], evidence: pointer("49 CFR 570.5(c)(1), operating condition") },
      { id: "free", phase: "OPERATION", dependsOn: ["conditions"], evidence: pointer("49 CFR 570.5(c)(1), distance A") },
      { id: "depressed", phase: "OPERATION", dependsOn: ["free", "conditions"], evidence: pointer("49 CFR 570.5 introductory text and (c)(1), distance B") },
      { id: "comparison", phase: "COMPLETION", dependsOn: ["free", "depressed"], evidence: pointer("49 CFR 570.5(c), reserve comparison") },
    ],
  };
  const revisions: FastenerSourceRevision[] = [{ id: source.id, revision: source.revision, state: "PUBLISHED", grants }];
  const hold = (reason: string, stepId?: string) => ({ status: "WITHHELD" as const, reason, stepId, source });
  const sequence = verifyProcedureSequence({ execution, currentConfiguration, definition, sources: revisions, context, evidence, now });
  // Review applicability alone before requiring a measurement for an exempt
  // vehicle. The common verifier still checks the configuration and its receipt.
  if (sequence.status === "WITHHELD" && ![
    "PREREQUISITE_UNSATISFIED", "SEQUENCE_INCOMPLETE", "COMPLETION_UNCONFIRMED",
  ].includes(sequence.reason)) return hold(sequence.reason, sequence.stepId);
  if (sequence.status === "WITHHELD" && sequence.stepId === "applicability") return hold(sequence.reason, sequence.stepId);
  const reported = (stepId: string) => evidence.find(receipt => receipt.stepId === stepId)?.observation;
  const scope = observations.applicability.safeParse(reported("applicability"));
  if (!scope.success || scope.data.kind === "UNKNOWN") return hold("SCOPE_UNVERIFIED", "applicability");
  const { kind, gvwrLb, brakes, designTravel } = scope.data;
  if (kind !== "MOTOR_VEHICLE" || gvwrLb > 10_000) return { status: "OUT_OF_SCOPE" as const, source };
  if (brakes === "CENTRAL_HYDRAULIC_FULL_POWER" || designTravel === "OVER_80_PERCENT") {
    return { status: "EXEMPT" as const, source };
  }
  if (brakes === "UNKNOWN" || designTravel === "UNKNOWN") return hold("EXEMPTION_UNVERIFIED", "applicability");
  if (sequence.status === "WITHHELD") return hold(sequence.reason, sequence.stepId);

  const conditions = observations.conditions.safeParse(reported("conditions"));
  if (!conditions.success || (brakes === "POWER_ASSISTED" && conditions.data.engineRunning !== true)) {
    return hold("OPERATING_CONDITION_UNVERIFIED", "conditions");
  }
  const free = observations.free.safeParse(reported("free"));
  const depressed = observations.depressed.safeParse(reported("depressed"));
  if (!free.success || free.data.value <= 0) return hold("INVALID_FREE_DISTANCE", "free");
  if (!depressed.success) return hold("INVALID_DEPRESSED_DISTANCE", "depressed");
  if (depressed.data.appliedForceLbf !== (brakes === "POWER_ASSISTED" ? 25 : 50)) {
    return hold("APPLIED_FORCE_MISMATCH", "depressed");
  }
  const a = free.data;
  const b = depressed.data;
  if (a.unit !== b.unit || a.travelStopId !== b.travelStopId || b.value > a.value) {
    return hold("INCOMPARABLE_DISTANCES", "depressed");
  }

  return {
    status: b.value * 5 >= a.value ? "WITHIN_RECORDED_LIMIT" as const : "ABOVE_RECORDED_LIMIT" as const,
    pedalTravelPercent: (1 - b.value / a.value) * 100,
    execution: sequence.execution,
    source,
  };
}
