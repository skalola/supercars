import { engineeringObservations, type NumericObservation } from "./engineering-perception";
import { calculateEngineering } from "./engineering-tools";
import { canonicalUnit, units } from "./engineering-units";

// Volume over elapsed time describes one collection event. Reservoir capacity,
// elapsed time since a repair, and a proposed test do not establish a flow.
const collection = /\b(?:collected|caught|delivered|dispensed|pumped|discharged|flowed|drained|filled|captured|yielded|produced)\b/i;

export function timedVolumeOperands(report: string, readings: readonly NumericObservation[]) {
  if (readings.length !== 2 || /[;!?]|\.(?!\d)|\b(?:not|never|could|would|should|if|maybe|might|rated|specification|expected|target|capacity|minimum|maximum|at least|at most|more than|less than|before|after|ago|delay|another|different|instead)\b/i.test(report.trim().replace(/\.$/, ""))) return;
  const volume = readings.find(r => units[r.unit] === "volume");
  const time = readings.find(r => units[r.unit] === "time");
  if (!volume || !time || volume.turn !== time.turn || time.value <= 0 || volume.value < 0) return;
  const text = report.slice(0, volume.start);
  if (!collection.test(report)) return;
  const elapsed = volume.start < time.start
    ? /^\s*(?:(?:of )?[a-z]+\s+)?(?:in|during|over)\s+(?:exactly\s+)?$/i.test(report.slice(volume.end, time.start))
    : /\b(?:in|during|over|for)\s*$/i.test(report.slice(0, time.start)) && collection.test(text.slice(time.end));
  if (!elapsed) return;
  return [volume, time] as const;
}

export function timedVolumeCalculation(report: string, question: string) {
  const operands = timedVolumeOperands(report, engineeringObservations([report]));
  if (!operands || !/^(?:what|how (?:much|many)|calculate|find|express|give)\b/i.test(question)) return;
  if (/\b(?:should|normal|prove|fault|replace|wrong|specification|limit|enough|adequate|meet|safe|minimum|maximum|expected)\b/i.test(question)) return;
  // Consume the whole explicitly requested unit. Never silently answer in L/min
  // when the requested dimension or target unit is unsupported.
  const requested = question.match(/\b(?:in|into|as)\s+(.+?)\s*[?!.]?$/i)?.[1];
  const unit = requested ? canonicalUnit(requested) : undefined;
  if (requested && (!unit || units[unit] !== "flow")) return;
  if (!/\b(?:flow(?: rate)?|(?:delivery|discharge|collection) rate)\b/i.test(question)) return;
  if (!unit && !/\b(?:flow|delivery|discharge|collection) rate(?:\s+(?:was|is) (?:it|that|this))?\s*\?$/i.test(question)) return;
  const result = calculateEngineering("flow", operands, unit ?? "L/min");
  if (!result.ok) return;
  return { title: result.value + " " + result.unit, detail: "Divide the collected volume (" + operands[0].quote + ") by its collection interval (" + operands[1].quote + "). The result is the average volumetric flow over that interval." };
}
