import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";

const number = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)`;
const unit = String.raw`(?:mm|(?:degrees?\s*|°\s*)?[cf])\b`;
const bounds = new RegExp(String.raw`\b(?:window|range|specification|spec|allows|between)\s*(?:(?:is|of|allows|from)\s+)?(${number})\s*(${unit})?\s*(?:to|through|and|[-–])\s*(${number})\s*(${unit})`, "gi");
const measured = new RegExp(String.raw`\b(?:measured (?:value|clearance|temperature)|actual (?:clearance|temperature)|(?:level )?check (?:was |is )?(?:performed |done |made )?at|(?:fluid|atf) (?:was|is) at)\s*(?:(?:is|was|of)\s+|[:=]\s*)?(${number})\s*(${unit})`, "gi");

export function transmissionServiceWindow(stem: string): ConsumerGuidance | undefined {
  if (/\b(?:coolant|brake fluid|power steering|engine oil)\b/.test(stem)) return undefined;
  const temperature = /\b(?:fluid[- ]level|atf level)\b/.test(stem) && /\btemperature\b/.test(stem);
  const pack = /\bclutch (?:pack|stack)\b/.test(stem) && /\bclearance\b/.test(stem);
  if (temperature === pack || !/\d/.test(stem)) return undefined;
  const evidence = temperature ? transmissionServiceEvidence.temperature : transmissionServiceEvidence.clutchPack;
  const sources = [{ label: evidence.source.publisher + " service reference", href: evidence.source.url }];
  const ranges = [...stem.matchAll(bounds)];
  const samples = [...stem.matchAll(measured)];
  const units = [ranges[0]?.[2], ranges[0]?.[4], samples[0]?.[2]]
    .filter((value): value is string => Boolean(value))
    .map(value => value === "mm" ? "mm" : value.trim().slice(-1));
  const low = Number(ranges[0]?.[1]);
  const high = Number(ranges[0]?.[3]);
  const actual = Number(samples[0]?.[1]);
  if (ranges.length !== 1 || samples.length !== 1 || new Set(units).size !== 1
    || !(temperature ? ["c", "f"] : ["mm"]).includes(units[0]) || ![low, high, actual].every(Number.isFinite) || low >= high
    || (!temperature && (actual < 0 || low < 0)) || /\b(?:not (?:measured|performed|at)|unsure|yesterday|correction)\b/.test(stem)) {
    return { urgency: "UNDETERMINED", title: "Confirm the transmission service measurements", detail: evidence.relationship,
      question: temperature ? "What fluid temperature window does the procedure specify, and what was the fluid temperature at the level check?"
        : "What clearance range does the procedure specify for this pack, and what was its measured clearance in the same units?", sources };
  }
  const unitLabel = temperature ? "°" + units[0].toUpperCase() : "mm";
  const distance = Number(Math.max(actual - high, low - actual, 0).toFixed(9));
  const position = actual < low ? "below the minimum" : actual > high ? "above the maximum" : "inside the supplied range";
  return { urgency: "UNDETERMINED", title: temperature
    ? distance ? "Repeat the level check in the specified temperature window" : "The fluid temperature meets the supplied condition"
    : distance ? `Clutch pack clearance is ${distance} ${unitLabel} ${position}` : "Clutch pack clearance meets the supplied interval",
    detail: `The measurement is ${actual} ${unitLabel}. The supplied interval is ${low}–${high} ${unitLabel}. ${temperature
      ? "Temperature is one prerequisite. Verify the remaining vehicle-specific conditions before interpreting fluid level."
      : "Verify the assembly and measurement setup before selecting a repair."}`, sources };
}
