import { verifyFastenerExecution } from "./fastener-execution";
import { permitsSpecification, type FastenerQuestion, type FastenerSourceRevision, type FastenerSpecification,
  type SpecificationGrant } from "./verified-fastener-specification";

type EvidencePointer = { locator: string; sha256: string };
type ProcedurePhase = "PRECONDITION" | "SAFETY" | "OPERATION" | "COMPLETION";

const fastenerIdentityKeys = ["componentId", "componentPosition", "fastenerId"] as const;
type TighteningRequirement = Record<typeof fastenerIdentityKeys[number], string> & {
  assertionId: string;
  sourceId: string;
  sourceRevision: string;
};

export type VerifiedProcedureStep = {
  id: string;
  phase: ProcedurePhase;
  dependsOn: readonly string[];
  evidence: EvidencePointer;
  tightening?: TighteningRequirement;
};

export type VerifiedProcedureDefinition = {
  id: string;
  revision: string;
  state: "PUBLISHED" | "WITHDRAWN" | "QUARANTINED";
  separatelyReviewed: boolean;
  source: { id: string; revision: string; evidence: EvidencePointer };
  grants: readonly SpecificationGrant[];
  applicability: {
    vehicleId: string;
    configurationRevision: number;
    installationId: string;
    installedPartId: string;
  };
  steps: readonly VerifiedProcedureStep[];
};

type ConfigurationPin = VerifiedProcedureDefinition["applicability"];
type ExecutionPin = ConfigurationPin & { procedureId: string; procedureRevision: string; executionId: string };
type FastenerContext = {
  assertions: readonly FastenerSpecification[];
  installations: readonly (ConfigurationPin & {stepId: string; question: FastenerQuestion})[];
};
type TighteningProof = Extract<ReturnType<typeof verifyFastenerExecution>, {status: "VERIFIED"}>;

export type ProcedureExecutionEvidence = ExecutionPin & {
  stepId: string;
  result: "SATISFIED" | "FAILED" | "UNKNOWN";
  independentlyReviewed: boolean;
  evidence: EvidencePointer;
  observedAt: number;
  validUntil?: number;
  tighteningRecord?: unknown;
};

export type VerifiedProcedureExecution =
  | { status: "WITHHELD"; reason: "CONFIGURATION_MISMATCH" | "PROCEDURE_UNAVAILABLE" |
      "INVALID_SEQUENCE" | "INVALID_EXECUTION_EVIDENCE" | "PREREQUISITE_UNSATISFIED" |
      "SEQUENCE_INCOMPLETE" | "COMPLETION_UNCONFIRMED" | "TIGHTENING_UNCONFIRMED"; stepId?: string }
  | { status: "VERIFIED_COMPLETE"; execution: ExecutionPin;
      source: VerifiedProcedureDefinition["source"]; verifiedStepIds: string[]; tighteningProofs?: {stepId: string; proof: TighteningProof}[] };

const nonempty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
function validEvidence(pointer: EvidencePointer) {
  return nonempty(pointer?.locator) && /^[0-9a-f]{64}$/.test(pointer.sha256);
}
function sameConfiguration(a: ConfigurationPin, b: ConfigurationPin) {
  return Number.isSafeInteger(a.configurationRevision) && a.configurationRevision > 0 &&
    a.configurationRevision === b.configurationRevision &&
    (["vehicleId", "installationId", "installedPartId"] as const).every(key => nonempty(a[key]) && a[key] === b[key]);
}
const phaseOrder: Record<ProcedurePhase, number> = { PRECONDITION: 0, SAFETY: 0, OPERATION: 1, COMPLETION: 2 };
function validSequence(steps: readonly VerifiedProcedureStep[]) {
  if (!steps.length || steps.length > 128) return false;
  const seen = new Set<string>();
  let previous = 0;
  for (const step of steps) {
    const phase = phaseOrder[step.phase];
    if (!Number.isInteger(phase) || phase < previous || !nonempty(step.id) || seen.has(step.id)
      || !validEvidence(step.evidence) || !step.dependsOn.every(id => seen.has(id))
      || new Set(step.dependsOn).size !== step.dependsOn.length) return false;
    if (step.tightening !== undefined) {
      const requirement = step.tightening;
      if (step.phase !== "OPERATION" || !requirement || !([...fastenerIdentityKeys, "assertionId", "sourceId", "sourceRevision"] as const)
          .every(key => nonempty(requirement[key]))) return false;
    }
    seen.add(step.id);
    previous = phase;
  }
  return (["SAFETY", "OPERATION", "COMPLETION"] as const).every(phase => steps.some(step => step.phase === phase));
}

/** Verify existing observations. This does not generate steps, authorize work, or establish a repair diagnosis. */
export function verifyProcedureSequence({
  execution, currentConfiguration, definition, sources, context, evidence, now, fasteners,
}: {
  execution: ExecutionPin;
  currentConfiguration: ConfigurationPin & { independentlyReviewed: boolean };
  definition: VerifiedProcedureDefinition;
  sources: readonly FastenerSourceRevision[];
  context: SpecificationGrant;
  evidence: readonly ProcedureExecutionEvidence[];
  now: number;
  /** Server-selected records and reviewed installation questions for this execution. */
  fasteners?: FastenerContext;
}): VerifiedProcedureExecution {
  const hold = (reason: Extract<VerifiedProcedureExecution, { status: "WITHHELD" }>["reason"], stepId?: string) =>
    ({ status: "WITHHELD" as const, reason, ...(stepId ? { stepId } : {}) });
  if (currentConfiguration.independentlyReviewed !== true || !sameConfiguration(execution, currentConfiguration))
    return hold("CONFIGURATION_MISMATCH");

  const active = sources.filter(source => source.id === definition.source.id && source.state === "PUBLISHED");
  const revisionMatches = sources.filter(source => source.id === definition.source.id && source.revision === definition.source.revision);
  if (!nonempty(execution.procedureId) || !nonempty(execution.procedureRevision) || !nonempty(execution.executionId) ||
    definition.id !== execution.procedureId || definition.revision !== execution.procedureRevision ||
    definition.state !== "PUBLISHED" || definition.separatelyReviewed !== true || !sameConfiguration(execution, definition.applicability) ||
    !nonempty(definition.source.id) || !nonempty(definition.source.revision) || !validEvidence(definition.source.evidence) ||
    active.length !== 1 || revisionMatches.length !== 1 || active[0].revision !== definition.source.revision ||
    !permitsSpecification(definition.grants, context) || !permitsSpecification(active[0].grants, context)) return hold("PROCEDURE_UNAVAILABLE");

  if (!validSequence(definition.steps)) return hold("INVALID_SEQUENCE");
  if (!Number.isSafeInteger(now) || now < 0 || evidence.length > definition.steps.length) return hold("INVALID_EXECUTION_EVIDENCE");

  const records = new Map<string, ProcedureExecutionEvidence>();
  // Instructions establish what was required, never that the work occurred.
  const instructionPointers = [definition.source.evidence, ...definition.steps.map(step => step.evidence)];
  const observationPointers = new Set(instructionPointers.map(pointer => JSON.stringify([pointer.locator, pointer.sha256])));
  const instructionHashes = new Set(instructionPointers.map(pointer => pointer.sha256));
  const steps = new Map(definition.steps.map(step => [step.id, step]));
  for (const receipt of evidence) {
    const step = steps.get(receipt.stepId);
    if (records.has(receipt.stepId) || !step || (receipt.tighteningRecord !== undefined && !step.tightening)
        || !sameConfiguration(execution, receipt)
        || receipt.executionId !== execution.executionId || receipt.procedureId !== execution.procedureId ||
        receipt.procedureRevision !== execution.procedureRevision || receipt.independentlyReviewed !== true ||
        !validEvidence(receipt.evidence) || !Number.isSafeInteger(receipt.observedAt) ||
        receipt.observedAt < 0 || receipt.observedAt > now) return hold("INVALID_EXECUTION_EVIDENCE");
    const pointer = JSON.stringify([receipt.evidence.locator, receipt.evidence.sha256]);
    if (observationPointers.has(pointer)) return hold("INVALID_EXECUTION_EVIDENCE");
    observationPointers.add(pointer);
    records.set(receipt.stepId, receipt);
  }

  // Source order is authoritative. Distinct observation times establish the
  // claimed execution order without trusting the array's insertion order.
  let observedAt = -1;
  const validThrough = Math.max(...definition.steps.filter(step => step.phase === "OPERATION")
    .map(step => records.get(step.id)?.observedAt ?? 0));
  // A completion check can explicitly require a condition after operations end.
  const conditionChecks = new Map<string, number>();
  for (const step of definition.steps) {
    if (step.phase !== "COMPLETION") continue;
    const observedAt = records.get(step.id)?.observedAt ?? 0;
    for (const dependency of step.dependsOn) {
      conditionChecks.set(dependency, Math.max(conditionChecks.get(dependency) ?? 0, observedAt));
    }
  }
  const tighteningProofs: {stepId: string; proof: TighteningProof}[] = [];
  for (const step of definition.steps) {
    const receipt = records.get(step.id);
    const requirement = step.phase === "PRECONDITION" || step.phase === "SAFETY";
    if (receipt?.result !== "SATISFIED" || (requirement &&
        (!Number.isSafeInteger(receipt.validUntil) || receipt.validUntil! < Math.max(receipt.observedAt, validThrough, conditionChecks.get(step.id) ?? 0)))) {
      return hold(requirement ? "PREREQUISITE_UNSATISFIED" : step.phase === "COMPLETION"
        ? "COMPLETION_UNCONFIRMED" : "SEQUENCE_INCOMPLETE", step.id);
    }
    if (receipt.observedAt <= observedAt) return hold("INVALID_SEQUENCE", step.id);
    observedAt = receipt.observedAt;
    const tightening = step.tightening;
    if (tightening) {
      const installations = fasteners?.installations.filter(binding => binding.stepId === step.id);
      const binding = installations?.length === 1 ? installations[0] : undefined;
      const installed = binding?.question.installed;
      if (!fasteners || !binding || !sameConfiguration(execution, binding) ||
          binding.question.vehicle.revision !== execution.configurationRevision ||
          installed?.installedPartId !== execution.installedPartId ||
          fastenerIdentityKeys.some(key => installed?.[key] !== tightening[key])) {
        return hold("TIGHTENING_UNCONFIRMED", step.id);
      }
      const proof = verifyFastenerExecution({
        question: binding.question, context, sources, assertions: fasteners.assertions,
      }, receipt.tighteningRecord);
      if (proof.status !== "VERIFIED" || !proof.evidence.some(item => item.assertionId === tightening.assertionId &&
          item.id === tightening.sourceId && item.revision === tightening.sourceRevision) ||
          instructionHashes.has(receipt.evidence.sha256) ||
          proof.evidence.some(item => item.evidenceSha256 === receipt.evidence.sha256)) {
        return hold("TIGHTENING_UNCONFIRMED", step.id);
      }
      tighteningProofs.push({stepId: step.id, proof});
    }
  }
  return { status: "VERIFIED_COMPLETE", execution, source: definition.source,
    verifiedStepIds: definition.steps.map(step => step.id),
    ...(tighteningProofs.length ? {tighteningProofs} : {}) };
}
