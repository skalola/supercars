// A capture belongs to one vehicle and run. Select one actuator and instant from that capture.
import { z } from "zod";
import { actuatorFacts, planActuatorCheck } from "./actuator-provenance";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/);
// Preserve source precision. Rounding distinct samples to milliseconds can falsely corroborate movement.
const instant = z.iso.datetime().regex(/\.\d{3,9}Z$/, "Use UTC with three to nine fractional digits.");
const role = z.enum(["TARGET", "DRIVE", "SENSOR", "PHYSICAL", "UNKNOWN"]);
const sample = z.strictObject({
  actuatorId: id, at: instant, channelId: id, originId: id.nullable(), role,
  // A discrete state uses a partner-defined scale shared by both instruments.
  position: z.strictObject({ scaleId: id, state: id }).optional(),
  method: z.enum(["DIRECT_VISUAL", "INDEPENDENT_INSTRUMENT"]).optional(),
});
export const actuatorCapture = z.strictObject({
  version: z.literal(1), vehicleRef: id, captureId: id, actuatorId: id, at: instant,
  question: z.enum(["POSITION", "TIMING", "FACTORY_LIMIT"]), samples: z.array(sample).min(1).max(24),
}).superRefine((capture, ctx) => {
  const channels = new Map<string, string>();
  const origins = new Map<string, string>();
  for (const [index, s] of capture.samples.entries()) {
    const add = (message: string) => ctx.addIssue({ code: "custom", path: ["samples", index], message });
    if ((s.role === "UNKNOWN") !== (s.originId === null)) add("Declare the underlying origin for every known role.");
    if ((s.role === "PHYSICAL") !== Boolean(s.method)) add("Only physical observations carry an independent observation method.");
    if (s.position && !["SENSOR", "PHYSICAL", "TARGET"].includes(s.role)) add("This role cannot establish a comparable position.");
    const channel = JSON.stringify([s.actuatorId, s.channelId]);
    const identity = JSON.stringify([s.originId, s.role, s.method]);
    if (channels.has(channel) && channels.get(channel) !== identity) add("Channel identity changed within the capture.");
    channels.set(channel, identity);
    if (s.originId !== null) {
      const origin = JSON.stringify([s.actuatorId, s.originId]);
      const semantics = JSON.stringify([s.role, s.method]);
      if (origins.has(origin) && origins.get(origin) !== semantics) add("One origin cannot represent distinct evidence roles or methods.");
      origins.set(origin, semantics);
    }
  }
});

export function assessActuatorCapture(input: z.infer<typeof actuatorCapture>) {
  const selected = input.samples.filter(s => s.actuatorId === input.actuatorId && s.at === input.at);
  const facts = new Set<z.infer<typeof actuatorFacts>>();
  const targets = selected.filter(s => s.role === "TARGET");
  const sensors = selected.filter(s => s.role === "SENSOR");
  const physical = selected.filter(s => s.role === "PHYSICAL");
  const seen = new Map<string, string>();
  for (const s of selected) {
    facts.add(s.role === "UNKNOWN" ? "UNKNOWN_LINEAGE" : s.role);
    if (s.role === "SENSOR" && s.originId) {
      if (seen.has(s.originId) && seen.get(s.originId) !== s.channelId) facts.add("MIRROR");
      seen.set(s.originId, s.channelId);
    }
  }
  if (sensors.length || physical.length) facts.add("SINGLE_INSTANT");
  let followUp: string | undefined;
  const question = input.question;
  // Position at one instant establishes agreement or disagreement only. It
  // cannot establish travel, settling time, or the cause of a discrepancy.
  const positions = [...targets, ...physical].map(s => s.position);
  const oneScale = positions.every(Boolean) && new Set(positions.map(p => p?.scaleId)).size === 1;
  const oneState = (samples: typeof selected) => new Set(samples.map(s => s.position?.state)).size === 1;
  const commandComparison = question === "POSITION" && targets.length && physical.length &&
    oneScale && oneState(targets) && oneState(physical)
    ? { scaleId: targets[0].position!.scaleId, requested: targets[0].position!.state,
        observed: physical[0].position!.state, agrees: targets[0].position!.state === physical[0].position!.state }
    : undefined;
  if (question === "POSITION" && sensors.length && physical.length) {
    const positions = [...sensors, ...physical].map(s => s.position);
    if (positions.some(p => !p) || new Set(positions.map(p => p?.scaleId)).size !== 1) {
      followUp = "Which common position scale and state apply to the sensor and the physical observation?";
    } else if (new Set(sensors.map(s => s.position?.state)).size !== 1 || new Set(physical.map(s => s.position?.state)).size !== 1) {
      followUp = "Which of the conflicting readings belongs to this actuator at the selected instant?";
    } else {
      facts.add(sensors[0].position?.state === physical[0].position?.state ? "SAME_EVENT_AGREES" : "SAME_EVENT_DISAGREES");
    }
  }
  if (!selected.length) followUp = "Which capture time contains a reading for the selected actuator?";
  // Never repeat a request for an independent check already recorded at a different instant.
  if (question === "POSITION" && !physical.length && sensors.length &&
      input.samples.some(s => s.actuatorId === input.actuatorId && s.role === "PHYSICAL")) {
    followUp = "Can you align the physical observation and sensor reading to the same capture time?";
  }
  if (question === "POSITION" && physical.length && !sensors.length) {
    followUp = "Which sensor reading corresponds to the physical observation at this capture time?";
  }
  if (question === "TIMING" && selected.length && new Set(input.samples
    .filter(s => s.actuatorId === input.actuatorId && s.role === "SENSOR").map(s => s.at)).size > 1) {
    followUp = "Which request transition and service interval should be compared with the recorded trace?";
  }
  if (question === "FACTORY_LIMIT") followUp = undefined;
  const plan = planActuatorCheck(followUp ? "UNCLEAR" : question, facts);
  return { captureId: input.captureId, vehicleRef: input.vehicleRef, actuatorId: input.actuatorId, at: input.at,
    ...(commandComparison && { commandComparison }),
    selectedSamples: selected.length, excludedSamples: input.samples.length - selected.length,
    origins: [...new Set(selected.flatMap(s => s.originId === null ? [] : [s.originId]))].sort(),
    facts: [...facts].sort(), ...plan, followUp: followUp ?? (plan.decision === "IDENTIFY_SOURCES"
      ? "Which underlying sensor, command, or physical measurement supplied the unidentified channel?" : null) };
}
