import { bindFastenerConfiguration } from "../domain/fastener-configuration";
import { verifyProcedureSequence, type VerifiedProcedureExecution } from "../domain/verified-procedure-sequence";
import type { FastenerSpecification } from "../domain/verified-fastener-specification";

type Procedure = Parameters<typeof verifyProcedureSequence>[0];
type Configuration = Omit<Parameters<typeof bindFastenerConfiguration>[0], "target" | "expectedRevision">;

/** Resolve installation pins from the reviewed journal at verification time. */
export function verifyConfiguredTightening(
  procedure: Omit<Procedure, "currentConfiguration" | "fasteners">,
  configuration: Configuration,
  assertions: readonly FastenerSpecification[],
): VerifiedProcedureExecution {
  const { vehicleId, configurationRevision, installationId, installedPartId } = procedure.execution;
  const pin = { vehicleId, configurationRevision, installationId, installedPartId };
  const installations = [];
  for (const step of procedure.definition.steps) {
    if (!step.tightening) continue;
    const { componentId, componentPosition, fastenerId } = step.tightening;
    const binding = bindFastenerConfiguration({
      ...configuration, expectedRevision: configurationRevision,
      target: { componentId, slot: componentPosition, fastenerId },
    });
    if (binding.status !== "BOUND" || configuration.identity.vehicleId !== vehicleId ||
        binding.installationId !== installationId || binding.question.installed?.installedPartId !== installedPartId) {
      return { status: "WITHHELD", reason: "CONFIGURATION_MISMATCH", stepId: step.id };
    }
    installations.push({ ...pin, stepId: step.id, question: binding.question });
  }
  if (!installations.length) return { status: "WITHHELD", reason: "INVALID_SEQUENCE" };
  return verifyProcedureSequence({
    ...procedure, currentConfiguration: { ...pin, independentlyReviewed: true },
    fasteners: { assertions, installations },
  });
}
