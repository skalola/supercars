import { z } from "zod";
import {
  readOwnerDiagnosticMemory,
  findDiagnosticVariant,
} from "@/modules/vehicle-workspace/infrastructure/diagnostic-vehicle-memory";
import { MECHANIC_GENERAL_PROFILES } from "../domain/assistant-profiles";
import { replayMechanicConversation } from "../domain/diagnostic-investigation";
import { MECHANIC_ARCHITECTURES } from "../domain/mechanic-100-family";
import { assessAdaptiveInvestigation, investigationBinding } from "./adaptive-investigation";

export class AdaptiveConfigurationError extends Error {}

const id = z.string().trim().min(1).max(160);
const labels = z.array(z.string().min(1).max(1000)).max(32);
const chargingEquipment = { mode: z.enum(["AC", "DC"]), equipmentKey: id, supplyKey: id };
const chargingSession = z.discriminatedUnion("outcome", [
  z.strictObject({
    ...chargingEquipment,
    outcome: z.literal("INTERRUPTED"),
    phase: z.enum(["HANDSHAKE", "ENERGY_TRANSFER"]),
  }),
  z.strictObject({ ...chargingEquipment, outcome: z.literal("COMPLETED") }),
]);
const finding = z.strictObject({
  chargingComparison: z.tuple([chargingSession, chargingSession]).optional(),
  id,
  provenance: z.enum(["REPORTED", "VERIFIED_TEST"]),
  testConditions: labels.optional(),
  measurement: z
    .strictObject({
      conditions: labels,
      readings: z
        .array(
          z.strictObject({
            id,
            unit: id,
            value: z.number(),
            limit: z.number(),
            limitReference: id,
          }),
        )
        .max(24),
    })
    .optional(),
  componentComparison: z
    .strictObject({
      conditions: labels,
      originalCylinder: z.number().int(),
      destinationCylinder: z.number().int(),
      observedCylinders: z.array(z.number().int()).max(32),
    })
    .optional(),
});
export const adaptiveReplayInput = z.strictObject({
  audience: z.enum(["CONSUMER", "SERVICE_SHOP", "PARTS_MAKER", "PARTS_RETAILER"]),
  tenant: id.nullable(),
  messages: z.array(z.string().min(1).max(1200)).min(1).max(12),
  ownerVehicle: z.strictObject({ userId: id, vehicleId: id }).optional(),
  identity: z.strictObject({
    makeSlug: id.optional(),
    modelSlug: id.optional(),
    year: z.number().int().optional(),
  }),
  modelId: id.optional(),
  variantId: id.optional(),
  candidates: z
    .array(
      z.strictObject({
        binding: z.string().regex(/^[0-9a-f]{64}$/),
        input: z.strictObject({
          familyId: id,
          architecture: z.enum(MECHANIC_ARCHITECTURES).nullable(),
          actor: z.enum(["OWNER", "TECHNICIAN"]),
          transmission: z.enum(["STEPPED_TORQUE_CONVERTER", "MANUAL_FRICTION_CLUTCH", "OTHER"]).optional(),
          requirements: z.enum(["CONFIRMED", "UNKNOWN", "CONFLICTING"]),
          findings: z.array(finding).max(32),
          confirmedPrerequisites: labels,
          completedChecks: labels,
        }),
      }),
    )
    .max(2),
});
// Trusted lab fixtures only. Private vehicle state never becomes provider context or cross-tenant evidence.
export async function replayAdaptiveCase(raw: unknown) {
  const input = adaptiveReplayInput.parse(raw);
  const profile = MECHANIC_GENERAL_PROFILES[input.audience];
  let identity = input.identity;
  if (input.ownerVehicle) {
    if (input.audience !== "CONSUMER" || input.tenant)
      throw new AdaptiveConfigurationError("Private owner memory is consumer scoped");
    const memory = await readOwnerDiagnosticMemory(input.ownerVehicle.userId, input.ownerVehicle.vehicleId);
    if (!memory || memory.modelId !== input.modelId)
      throw new AdaptiveConfigurationError("Owner vehicle or configuration is unavailable");
    identity = { modelSlug: memory.model.slug, makeSlug: memory.model.make.slug, year: memory.year };
    if (memory.modifications.length) input.candidates = [];
  }
  if (input.variantId && (!input.modelId || !(await findDiagnosticVariant(input.modelId, input.variantId))))
    throw new AdaptiveConfigurationError("Variant does not belong to this model");
  const active = replayMechanicConversation(input.messages, identity)!;
  return {
    binding: investigationBinding(active.observations, active.state.vehicle, input.modelId, input.variantId),
    assessment: await assessAdaptiveInvestigation(
      { ...input, identity },
      { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] },
    ),
  };
}
