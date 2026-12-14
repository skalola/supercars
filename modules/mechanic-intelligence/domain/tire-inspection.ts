import { z } from "zod";
import { verifyProcedureSequence, type ProcedureExecutionEvidence, type VerifiedProcedureDefinition }
  from "./verified-procedure-sequence";
import type { FastenerSourceRevision, SpecificationGrant } from "./verified-fastener-specification";

const govInfo = "https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol6";
export const treadInspectionSource = {
  id: "49-cfr-570.9-a",
  revision: "2025-10-01",
  href: `${govInfo}/pdf/CFR-2025-title49-vol6-sec570-9.pdf`,
  scopeHref: `${govInfo}/xhtml/CFR-2025-title49-vol6-part570.html`,
  rights: "US_GOVERNMENT_REGULATORY_TEXT",
  rightsHref: "https://uscode.house.gov/us/usc/t17/s105/",
  sha256: "f620514cedef9044b7be5547f906610d16ab8a312cd0ad6d8c29b09f47a1431f",
} as const;
const source = treadInspectionSource;
export const treadInspectionId = { procedureId: source.id, procedureRevision: source.revision } as const;
const grants: readonly SpecificationGrant[] = [
  { use: "INTERNAL_RESEARCH" }, { use: "NONCOMMERCIAL_EVALUATION" },
];

const vehicleScope = z.strictObject({
  kind: z.enum(["PASSENGER_CAR", "OTHER_MOTOR_VEHICLE", "MOTORCYCLE", "TRAILER", "UNKNOWN"]),
  gvwrLb: z.number().positive(),
});
const groove = z.number().int().nonnegative();
const position = z.number().min(0).lt(360);
const plan = z.strictObject({
  method: z.enum(["INDICATORS", "GAUGE"]),
  majorGrooves: z.tuple([groove, groove]),
  outsideCircumference: z.literal(true),
  approximatelyEvenSpacing: z.literal(true),
  positions: z.tuple([position, position, position]),
});
const indicator = z.strictObject({ groove, observation: z.enum(["EXPOSED", "NOT_EXPOSED"]) });
const gauge = z.strictObject({ groove, depth: z.number().nonnegative(), unit: z.enum(["in", "mm", "32nds-in"]) });
const sample = z.discriminatedUnion("method", [
  z.strictObject({ method: z.literal("INDICATORS"), position, readings: z.tuple([indicator, indicator]) }),
  z.strictObject({ method: z.literal("GAUGE"), position, readings: z.tuple([gauge, gauge]) }),
]);
const threshold = { in: 2 / 32, mm: 1.5875, "32nds-in": 2 } as const;

type ProcedureInput = Parameters<typeof verifyProcedureSequence>[0];
type TreadInspectionInput = Pick<ProcedureInput, "execution" | "currentConfiguration" | "context" | "now"> & {
  evidence: readonly (ProcedureExecutionEvidence & { observation?: unknown })[];
};
const sites = ["site-1", "site-2", "site-3"] as const;
const pointer = (locator: string) => ({ locator, sha256: source.sha256 });

/** Compare one installed tire's reviewed record with the pinned federal tread reference.
 * This covers tread depth only. It neither certifies a tire/vehicle nor determines State adoption. */
export function assessTreadInspection(input: TreadInspectionInput) {
  const { execution, currentConfiguration, evidence, context, now } = input;
  const definition: VerifiedProcedureDefinition = {
    id: source.id, revision: source.revision, state: "PUBLISHED", separatelyReviewed: true,
    applicability: currentConfiguration, grants,
    source: { id: source.id, revision: source.revision, evidence: pointer("49 CFR 570.9(a)–(a)(1)") },
    steps: [
      { id: "scope", phase: "PRECONDITION", dependsOn: [], evidence: pointer("49 CFR 570.3") },
      { id: "coverage", phase: "SAFETY", dependsOn: ["scope"], evidence: pointer("49 CFR 570.9(a)(1), inspection coverage") },
      ...sites.map((id, index) => ({
        id, phase: "OPERATION" as const, dependsOn: ["coverage"],
        evidence: pointer(`49 CFR 570.9(a)(1), examination location ${index + 1}`),
      })),
      { id: "comparison", phase: "COMPLETION", dependsOn: sites, evidence: pointer("49 CFR 570.9(a), tread depth criterion") },
    ],
  };
  const revisions: FastenerSourceRevision[] = [{ id: source.id, revision: source.revision, state: "PUBLISHED", grants }];
  const hold = (reason: string, stepId?: string) => ({ status: "WITHHELD" as const, reason, stepId, source });
  const sequence = verifyProcedureSequence({ execution, currentConfiguration, definition, sources: revisions, context, evidence, now });
  if (sequence.status === "WITHHELD" && (sequence.stepId === "scope" || ![
    "PREREQUISITE_UNSATISFIED", "SEQUENCE_INCOMPLETE", "COMPLETION_UNCONFIRMED",
  ].includes(sequence.reason))) return hold(sequence.reason, sequence.stepId);
  const reported = (stepId: string) => evidence.find(receipt => receipt.stepId === stepId)?.observation;
  const scope = vehicleScope.safeParse(reported("scope"));
  if (!scope.success || scope.data.kind === "UNKNOWN") return hold("SCOPE_UNVERIFIED", "scope");
  if (scope.data.kind === "TRAILER" || scope.data.kind === "MOTORCYCLE" || scope.data.gvwrLb > 10_000) {
    return { status: "OUT_OF_SCOPE" as const, source };
  }
  if (sequence.status === "WITHHELD") return hold(sequence.reason, sequence.stepId);

  // The reference names indicator coverage. Use the same conservative evidence
  // coverage for gauge records without asserting an extra regulatory tolerance.
  const coverage = plan.safeParse(reported("coverage"));
  if (!coverage.success) return hold("COVERAGE_UNVERIFIED", "coverage");
  const { method, majorGrooves, positions } = coverage.data;
  const [first, second] = majorGrooves;
  if (Math.abs(second - first) !== 1 || new Set(positions).size !== 3) {
    return hold("COVERAGE_UNVERIFIED", "coverage");
  }
  if (method !== (scope.data.kind === "PASSENGER_CAR" ? "INDICATORS" : "GAUGE")) {
    return hold("METHOD_NOT_QUALIFIED", "coverage");
  }

  const belowLimitSites: string[] = [];
  for (const [index, stepId] of sites.entries()) {
    const observation = sample.safeParse(reported(stepId));
    if (!observation.success) return hold("SAMPLE_UNVERIFIED", stepId);
    const reading = observation.data;
    const grooves = new Set(reading.readings.map(entry => entry.groove));
    if (reading.method !== method || reading.position !== positions[index] ||
        grooves.size !== 2 || !grooves.has(first) || !grooves.has(second)) return hold("SAMPLE_SUBSTITUTION", stepId);
    const below = reading.method === "INDICATORS"
      ? reading.readings.some(entry => entry.observation === "EXPOSED")
      : reading.readings.some(entry => entry.depth < threshold[entry.unit]);
    if (below) belowLimitSites.push(stepId);
  }
  return {
    status: belowLimitSites.length ? "BELOW_RECORDED_LIMIT" as const : "WITHIN_RECORDED_LIMIT" as const,
    belowLimitSites,
    execution: sequence.execution,
    source,
  };
}
