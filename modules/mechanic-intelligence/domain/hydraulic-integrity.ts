import { z } from "zod";
import { pedalReserveInspectionSource } from "./inspection-procedure";

const reference = {
  ...pedalReserveInspectionSource, id: "49-cfr-570.5-b", clause: "49 CFR §570.5(b)(1)",
} as const;
const id = z.string().trim().min(1);
const event = z.strictObject({ eventId: id, evidenceId: id, independentlyReviewed: z.literal(true) });
const indication = event.extend({ observed: z.enum(["YES", "NO", "UNKNOWN"]) });
const identity = z.strictObject({ vehicleId: id, revision: z.number().int().positive() });
const recordSchema = z.strictObject({
  vehicle: identity.extend({
    inUse: z.literal(true), kind: z.literal("MOTOR_VEHICLE"), gvwrLb: z.number().positive().max(10000),
    serviceBrake: z.literal("HYDRAULIC"), independentlyReviewed: z.literal(true),
  }),
  capture: identity.extend({ eventId: id }),
  conditions: event.extend({ powerAssisted: z.boolean(), engineRunning: z.boolean().optional(), ignitionOn: z.boolean().optional() }),
  force: event.extend({ lbf: z.literal(125) }),
  duration: event.extend({ seconds: z.literal(10) }),
  pedalDrop: indication,
  lampIlluminated: indication.extend({ lampOperable: z.boolean() }),
  componentFailure: indication,
});

/** Evaluate reviewed observations under the 2025 light-vehicle inspection reference only. */
export function reviewHydraulicIntegrity(raw: unknown, safety: "IMMEDIATE" | "UNDETERMINED") {
  if (safety !== "UNDETERMINED") return { status: "SAFETY_FIRST" as const };
  const hold = (missing: string[]) => ({ status: "WITHHELD" as const, missing, source: reference });
  const parsed = recordSchema.safeParse(raw);
  if (!parsed.success) return hold(parsed.error.issues.map(issue => issue.path.join(".")));
  const { vehicle, capture, conditions, force, duration, pedalDrop, lampIlluminated, componentFailure } = parsed.data;
  if (vehicle.vehicleId !== capture.vehicleId || vehicle.revision !== capture.revision) return hold(["current vehicle revision"]);
  if ([conditions, force, duration, pedalDrop, lampIlluminated, componentFailure].some(row => row.eventId !== capture.eventId))
    return hold(["same inspection event"]);
  if (conditions.powerAssisted ? !conditions.engineRunning : !conditions.ignitionOn)
    return hold([conditions.powerAssisted ? "engineRunning" : "ignitionOn"]);
  const observations = { pedalDrop: pedalDrop.observed, lampIlluminated: lampIlluminated.observed,
    componentFailure: componentFailure.observed };
  const missing = Object.entries(observations).filter(([, state]) => state === "UNKNOWN").map(([name]) => name);
  if (!lampIlluminated.lampOperable) missing.push("lampOperable");
  if (componentFailure.observed === "YES") return { status: "COMPONENT_FAILURE" as const, observations, source: reference };
  if (missing.length) return { ...hold(missing), observations };
  return { status: "RECORDED_CRITERION_ONLY" as const, observations,
    indicatorCriterionMet: pedalDrop.observed === "NO" || lampIlluminated.observed === "NO",
    indicatorsDisagree: pedalDrop.observed !== lampIlluminated.observed,
    source: reference };
}
