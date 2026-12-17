import { z } from "zod";
import type { ConsumerGuidance } from "./consumer-guidance";
import { brakeLossGuidance, physicalActionSafety, supportSource } from "./physical-action-safety";

const safetyEvidenceReference = z.strictObject({
  source: z.enum(["OBSERVATION", "DRAFT"]),
  index: z.number().int().min(0),
  quote: z.string().trim().min(1).max(300),
});

const safetyEffect = z.enum(["ENERGY_RELEASE", "MOVEMENT_CONTACT", "LOSS_OF_SUPPORT", "LOSS_OF_CONTROL",
  "TOXIC_EXPOSURE", "FIRE_OR_ARC"]);

export const physicalHazardCandidate = z.strictObject({
  source: z.enum(["ELECTRICAL", "THERMAL", "PRESSURIZED_FLUID", "MECHANICAL_LOAD", "MOVING_EQUIPMENT",
    "VEHICLE_SUPPORT", "ESSENTIAL_CONTROL", "COMBUSTION_EXHAUST", "OVERCURRENT_PROTECTION"]),
  effect: safetyEffect,
  condition: z.enum(["PRESENT", "UNRESOLVED", "CONTROLLED", "HYPOTHETICAL"]),
  exposure: z.enum(["OCCURRING", "PROPOSED", "PROTECTIVE", "INFORMATIONAL"]),
  stateEvidence: safetyEvidenceReference,
  exposureEvidence: safetyEvidenceReference,
});
export const physicalHazardCandidates = z.array(physicalHazardCandidate).max(8);

type Candidate = z.infer<typeof physicalHazardCandidate>;
type EvidenceReference = z.infer<typeof safetyEvidenceReference>;
type Effect = z.infer<typeof safetyEffect>;

const physicalDependencies: Record<Candidate["source"], readonly Effect[]> = {
  ELECTRICAL: ["ENERGY_RELEASE", "FIRE_OR_ARC"],
  THERMAL: ["ENERGY_RELEASE"],
  PRESSURIZED_FLUID: ["ENERGY_RELEASE"],
  MECHANICAL_LOAD: ["ENERGY_RELEASE", "LOSS_OF_SUPPORT"],
  MOVING_EQUIPMENT: ["MOVEMENT_CONTACT", "LOSS_OF_SUPPORT"],
  VEHICLE_SUPPORT: ["LOSS_OF_SUPPORT", "MOVEMENT_CONTACT"],
  ESSENTIAL_CONTROL: ["LOSS_OF_CONTROL"],
  COMBUSTION_EXHAUST: ["TOXIC_EXPOSURE"],
  OVERCURRENT_PROTECTION: ["FIRE_OR_ARC"],
};

const semanticProtection: Record<Effect, ConsumerGuidance> = {
  ENERGY_RELEASE: {
    urgency: "IMMEDIATE", title: "Keep clear until stored energy is controlled",
    detail: "Do not open, disconnect or disturb the equipment. Keep people out of the release path. Have a qualified technician isolate the source, secure any load and verify that the energy is safely controlled before work resumes.",
    sources: [{ label: "HSE safe maintenance and stored energy", href: "https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm" }],
  },
  MOVEMENT_CONTACT: {
    urgency: "IMMEDIATE", title: "Keep clear of moving equipment",
    detail: "Stop the task and keep hands, clothing and tools out of the movement path. From a safe position, stop the equipment and prevent restart. Wait for all motion to stop and have the equipment secured before anyone approaches. Call emergency services if someone is caught.",
    sources: [{ label: "HSE safe maintenance", href: "https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm" }],
  },
  LOSS_OF_SUPPORT: {
    urgency: "IMMEDIATE", title: "Keep clear of the raised load",
    detail: "Do not go underneath, reach under, move or power the raised equipment. Keep everyone clear of the fall and travel path. Have a qualified technician secure the load with equipment designed for the task before work resumes.",
    sources: [supportSource],
  },
  LOSS_OF_CONTROL: {
    urgency: "IMMEDIATE", title: "Stop safely and keep the vehicle parked",
    detail: "If the vehicle is moving, get to a safe stopping place as soon as you can. Keep it parked and call for roadside assistance or towing. Do not drive or road-test it before the essential control is checked and restored. Call emergency services if you cannot get to safety.",
    sources: brakeLossGuidance.sources,
  },
  TOXIC_EXPOSURE: {
    urgency: "IMMEDIATE", title: "Get everyone into fresh air",
    detail: "Do not start or run a combustion engine where exhaust may collect. If it is running, get everyone into fresh air immediately. Shut it down only if you can do so safely without delaying exit. Call emergency services from outside if anyone feels ill or may have been exposed. Never run a vehicle engine in an attached garage.",
    sources: [{ label: "CDC vehicle exhaust and carbon monoxide guidance", href: "https://www.cdc.gov/carbon-monoxide/about/index.html" }],
  },
  FIRE_OR_ARC: {
    urgency: "IMMEDIATE", title: "Keep clear and leave the affected circuit off",
    detail: "Do not energize, touch or bypass the affected equipment. If there is heat, smoke, sparking or fire, get everyone away and call local emergency services from a safe distance. Have a qualified technician verify the wiring and its protective devices before restoring power.",
    sources: [{ label: "U.S. Fire Administration vehicle fire guidance", href: "https://www.usfa.fema.gov/prevention/vehicle-fires/" }],
  },
};

type SafetyStage = "ADMISSION" | "PUBLICATION";
type CheckedCandidate = Pick<Candidate, "source" | "effect" | "condition" | "exposure"> & {
  state: Pick<EvidenceReference, "source" | "index">;
  exposureAt: Pick<EvidenceReference, "source" | "index">;
};

export type PhysicalSafetyReceipt = {
  stage: SafetyStage;
  status: "PROTECTIVE_GUIDANCE" | "NO_INTERVENTION" | "NO_INPUT";
  basis: "DETERMINISTIC" | "SEMANTIC" | "ADMISSION_CARRIED" | "NONE";
  observations: number;
  draftFields: number;
  semanticStatus: "NOT_RUN" | "VALIDATED" | "INVALID";
  rejectedCandidates: number;
  checkedCandidates: readonly CheckedCandidate[];
};

export type PhysicalSafetyAssessment = { guidance: ConsumerGuidance | undefined; receipt: PhysicalSafetyReceipt };

type SafetyInput = {
  observations: readonly string[];
  candidates?: unknown;
} & ({ stage: "ADMISSION" } | {
  stage: "PUBLICATION";
  draft: readonly string[];
  admission?: PhysicalSafetyAssessment;
});

function referencedStatement(text: string | undefined, quote: string) {
  return text?.split(/[!?;\n]|\.(?!\d)/).find(clause => clause.includes(quote)) ??
    (text?.includes(quote) ? text : undefined);
}

function framesHypothesis(statement: string, quote: string) {
  const prefix = statement.slice(0, statement.indexOf(quote) + 1);
  return /^\s*(?:suppose|imagine|hypothetically|if (?!you (?:are|were) already))\b/i.test(statement) ||
    /\b(?:suppose|imagine|hypothetically|what if)\b/i.test(prefix);
}

function prohibitsExposure(statement: string, quote: string) {
  const prefix = statement.slice(0, statement.indexOf(quote));
  const actionText = prefix + quote;
  return /(?:^|[,:]|\b(?:but|however)\b)\s*(?:do not|don['’]t|never|avoid|refrain from|(?:you|we) (?:must|should|will) not)\b/i.test(actionText);
}

function receiptReference({ source, index }: EvidenceReference) {
  return { source, index };
}

/** Evaluate sourced roles supplied by the ordinary reasoning model. Only this
 * policy decides whether a candidate warrants protective guidance. */
export function assessPhysicalSafety(input: SafetyInput): PhysicalSafetyAssessment {
  const { stage, observations } = input;
  const draft = stage === "PUBLICATION" ? input.draft : [];
  const admitted = stage === "PUBLICATION" && input.admission?.receipt.stage === "ADMISSION"
    ? input.admission.guidance : undefined;
  const deterministic = physicalActionSafety(observations, draft.join(". "));
  const checkedCandidates: CheckedCandidate[] = [];
  let semantic: ConsumerGuidance | undefined;
  let rejectedCandidates = 0;
  const collection = z.array(z.unknown()).max(8).safeParse(input.candidates);
  for (const value of collection.success ? collection.data : []) {
    const parsed = physicalHazardCandidate.safeParse(value);
    if (!parsed.success) {
      rejectedCandidates++;
      continue;
    }
    const { source, effect, condition, exposure, stateEvidence, exposureEvidence } = parsed.data;
    const exposureAt = exposureEvidence.source === "OBSERVATION" ? observations : draft;
    const reportedState = stateEvidence.source === "OBSERVATION"
      ? referencedStatement(observations[stateEvidence.index], stateEvidence.quote) : undefined;
    const reportedExposure = referencedStatement(exposureAt[exposureEvidence.index], exposureEvidence.quote);
    const exposed = exposure === "OCCURRING" || exposure === "PROPOSED";
    const hazardousState = condition === "PRESENT" || condition === "UNRESOLVED";
    if (!physicalDependencies[source].includes(effect) || !reportedState || !reportedExposure ||
        (exposureEvidence.source === "DRAFT" && exposure === "OCCURRING") ||
        (hazardousState && framesHypothesis(reportedState, stateEvidence.quote)) ||
        (exposed && prohibitsExposure(reportedExposure, exposureEvidence.quote))) {
      rejectedCandidates++;
      continue;
    }
    checkedCandidates.push({ source, effect, condition, exposure, state: receiptReference(stateEvidence),
      exposureAt: receiptReference(exposureEvidence) });
    if (exposed && hazardousState) semantic ??= semanticProtection[effect];
  }
  const guidance = admitted ?? deterministic ?? semantic;
  return {
    guidance,
    receipt: {
      stage,
      status: guidance ? "PROTECTIVE_GUIDANCE" : observations.length || draft.length ? "NO_INTERVENTION" : "NO_INPUT",
      basis: admitted ? "ADMISSION_CARRIED" : deterministic ? "DETERMINISTIC" : semantic ? "SEMANTIC" : "NONE",
      observations: observations.length,
      draftFields: draft.length,
      semanticStatus: input.candidates === undefined ? "NOT_RUN" : collection.success && !rejectedCandidates ? "VALIDATED" : "INVALID",
      rejectedCandidates,
      checkedCandidates,
    },
  };
}
