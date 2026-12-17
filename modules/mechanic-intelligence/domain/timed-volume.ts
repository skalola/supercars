import { engineeringObservations, type NumericObservation } from "./engineering-perception";
import { mechanic100Sources } from "./mechanic-100-sources";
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
  // A thermal observation can motivate a flow test, but supplies neither
  // collected volume nor elapsed time. Leave measured flow records to their own path.
  const temperatureOnly = /^(?:a |the |my )?(?:transmission|atf) (?:fluid |oil )?cooler (?:line is (?:hot|warm) on one end and (?:cold|cool) on the other|inlet (?:is|feels) (?:hot|warm) and (?:its |the )?outlet (?:is|feels) (?:cold|cool|cooler))$/i;
  if (temperatureOnly.test(report) && /\bflow(?: rate)?\b/i.test(question)
      && /\b(?:enough|prove|establish|confirm|verify|tell|determine)\b/i.test(question)) {
    const source = mechanic100Sources.gmTransmissionCoolerFlow;
    return { informationalObjective: true as const, title: "Measure transmission cooler flow",
      detail: "The temperature difference alone cannot establish the fluid volume passing through the cooler per minute. Have the shop measure the cooler circuit’s flow rate using the fitted transmission’s procedure and specified test conditions. Compare that measurement with the applicable flow specification at the test fluid temperature before judging a restriction.",
      sources: [{ label: source.title, href: source.href }] };
  }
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
