import { z } from "zod";
import { selectVerifiedFastenerSpecification } from "./verified-fastener-specification";

const nonempty = z.string().trim().min(1);
const installedKeys = ["componentId", "componentPosition", "fastenerId", "installedPartId", "configuration"] as const;
export const fastenerExecutionRecordSchema = z.strictObject({
  vehicleRevision: z.number().int().positive(),
  componentId: nonempty,
  componentPosition: nonempty,
  fastenerId: nonempty,
  installedPartId: nonempty,
  configuration: z.enum(["FACTORY", "MODIFIED"]),
  fastenerCondition: z.enum(["NEW", "REUSED"]),
  lubrication: z.enum(["DRY", "SPECIFIED_LUBRICANT"]),
  lubricant: nonempty.optional(),
  stages: z.array(z.strictObject({
    stage: z.number().int().positive(),
    position: nonempty,
    kind: z.enum(["TORQUE", "ANGLE"]),
    value: z.number().finite().positive(),
    unit: nonempty,
  })),
});

export type FastenerExecutionRecord = z.infer<typeof fastenerExecutionRecordSchema>;
type SelectionInput = Parameters<typeof selectVerifiedFastenerSpecification>[0];

/**
 * Verify a recorded stage-major execution against the selected specification.
 * Each specified stage must cover every position in the prescribed sequence.
 * The specification provides setpoints, so no tolerance or unit conversion is inferred.
 */
export function verifyFastenerExecution(selection: SelectionInput, rawRecord: unknown) {
  const specification = selectVerifiedFastenerSpecification(selection);
  if (specification.status !== "VERIFIED") {
    return {status: "SPECIFICATION_UNAVAILABLE" as const, specification};
  }
  const parsed = fastenerExecutionRecordSchema.safeParse(rawRecord);
  const proof = {vehicleRevision: specification.vehicleRevision, evidence: specification.evidence};
  if (!parsed.success) {
    return {status: "REJECTED" as const, reason: "INVALID_RECORD" as const,
      fields: parsed.error.issues.map(issue => issue.path.join(".")), ...proof};
  }
  const record = parsed.data;
  const installed = selection.question.installed;
  const {tightening} = specification;
  const scope = installedKeys.filter(key => installed?.[key] !== record[key]);
  if (record.vehicleRevision !== specification.vehicleRevision || scope.length) {
    return {status: "REJECTED" as const, reason: "INSTALLATION_MISMATCH" as const,
      fields: [...(record.vehicleRevision !== specification.vehicleRevision ? ["vehicleRevision"] : []), ...scope],
      ...proof};
  }
  if (tightening.singleUse && record.fastenerCondition !== "NEW") {
    return {status: "REJECTED" as const, reason: "SINGLE_USE_CONFLICT" as const, ...proof};
  }
  if (record.fastenerCondition !== installed?.fastenerCondition || record.lubrication !== tightening.lubrication ||
      record.lubricant !== tightening.lubricant) {
    return {status: "REJECTED" as const, reason: "CONDITION_MISMATCH" as const, ...proof};
  }

  const expected = tightening.stages.flatMap((stage, index) =>
    tightening.sequence.map(position => ({...stage, stage: index + 1, position})));
  for (const [index, actual] of record.stages.entries()) {
    const required = expected[index];
    if (!required) return {status: "REJECTED" as const, reason: "EXTRA_STAGE" as const, index, actual, ...proof};
    const reason = actual.stage !== required.stage || actual.position !== required.position || actual.kind !== required.kind
      ? "STAGE_ORDER_MISMATCH" : actual.unit !== required.unit ? "UNIT_MISMATCH"
      : actual.value !== required.value ? "VALUE_MISMATCH" : undefined;
    if (reason) return {status: "REJECTED" as const, reason, index, expected: required, actual, ...proof};
  }
  if (record.stages.length < expected.length) {
    return {status: "INCOMPLETE" as const, reason: "MISSING_STAGES" as const,
      missing: expected.slice(record.stages.length), ...proof};
  }
  return {status: "VERIFIED" as const, stages: expected, ...proof};
}
