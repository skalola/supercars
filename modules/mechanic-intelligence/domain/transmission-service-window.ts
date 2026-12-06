import { workshopReport } from "./workshop-report";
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
  const ranges = [...stem.matchAll(bounds)];
  const samples = [...stem.matchAll(measured)];
  return compareWindow(temperature, ranges, samples, { uncertain: /\b(?:not (?:measured|performed|at)|unsure|yesterday|correction)\b/.test(stem) });
}

function compareWindow(temperature: boolean, ranges: RegExpMatchArray[], samples: RegExpMatchArray[],
  context: { uncertain?: boolean; fluid?: "ATF" | "UNSPECIFIED" }): ConsumerGuidance {
  const evidence = temperature ? transmissionServiceEvidence.temperature : transmissionServiceEvidence.clutchPack;
  const sources = [{ label: evidence.source.publisher + " service reference", href: evidence.source.url }];
  const units = [ranges[0]?.[2], ranges[0]?.[4], samples[0]?.[2]]
    .filter((value): value is string => Boolean(value))
    .map(value => value === "mm" ? "mm" : value.trim().slice(-1));
  const low = Number(ranges[0]?.[1]);
  const high = Number(ranges[0]?.[3]);
  const actual = Number(samples[0]?.[1]);
  if (ranges.length !== 1 || samples.length !== 1 || new Set(units).size !== 1
    || !(temperature ? ["c", "f"] : ["mm"]).includes(units[0]) || ![low, high, actual].every(Number.isFinite) || low >= high
    || (!temperature && (actual < 0 || low < 0)) || context.uncertain) {
    return { urgency: "UNDETERMINED", title: "Confirm the transmission service measurements", detail: evidence.relationship,
      question: temperature ? "What fluid temperature window does the procedure specify, and what was the fluid temperature at the level check?"
        : "What clearance range does the procedure specify for this pack, and what was its measured clearance in the same units?", sources };
  }
  const unitLabel = temperature ? "°" + units[0].toUpperCase() : "mm";
  const distance = Number(Math.max(actual - high, low - actual, 0).toPrecision(12));
  const position = actual < low ? "below the minimum" : actual > high ? "above the maximum" : "inside the supplied range";
  return { urgency: "UNDETERMINED",
    serviceDecision: context.fluid && distance > 0 ? { kind: "RECHECK_LEVEL", fluid: context.fluid, low, high, unit: units[0] === "c" ? "c" : "f" } : undefined,
    equivalentAnswers: !temperature && distance ? [`${distance} ${unitLabel} ${position}`] : undefined,
    title: temperature
    ? distance ? "Repeat the level check in the specified temperature window" : "The fluid temperature meets the supplied condition"
    : distance ? `Clutch pack clearance is ${distance} ${unitLabel} ${position}` : "Clutch pack clearance meets the supplied interval",
    detail: `The measurement is ${actual} ${unitLabel}. The supplied interval is ${low}–${high} ${unitLabel}. ${temperature
      ? (distance ? `Let the transmission fluid ${actual > high ? "cool" : "warm"} into the specified window and repeat the level check. ` : "") + "Temperature is one prerequisite. Verify the remaining vehicle-specific conditions before interpreting fluid level."
      : "Verify the assembly and measurement setup before selecting a repair."}`, sources };
}

const value = String.raw`([+-]?(?:\d+(?:\.\d+)?|\.\d+))`;
const tempUnit = String.raw`(?:degrees?\s*|°\s*)?[cf]`;
const determiner = "(?:(?:the|a|my|our) )?";
const interval = (units: string) => String.raw`${value}\s*(${units})?\s*(?:to|through|and|[-–])\s*${value}\s*(${units})`;
const fluidLimit = new RegExp(`^${determiner}(?:transmission )?(?:fluid[- ]level|atf[- ]level)(?: (?:procedure|check|test))?(?: (?:requires|specifies|calls for)(?: a)?)? temperature (?:window|range)(?: of| is| from)? ${interval(tempUnit)}$`);
const packLimit = new RegExp(`^${determiner}clutch (?:pack|stack)(?: clearance)? (?:spec(?:ification)?|range|allows|requires|calls for)(?: allows| is| of| from)? ${interval("mm")}(?: clearance)?$`);
const reading = (label: string, units: string) => new RegExp(String.raw`^${determiner}(?:${label})\s*(?:(?:is|was|of|at)\s+|[:=]\s*)?${value}\s*(${units})$`);
const fluidReading = reading("(?:level )?check (?:was |is )?(?:performed |done |made )?at|(?:measured|actual) (?:fluid )?temperature|(?:fluid|atf) temperature|(?:fluid|atf) (?:was|is) at", tempUnit);
const packReading = reading("(?:measured|actual) (?:value|clearance)|measured (?:clutch )?pack clearance", "mm");
const packAtLocation = new RegExp(String.raw`^(?:i|we) measured ${value}\s*(mm) (?:at|on) (?:the|this|that same) (?:clutch )?(?:pack|stack)$`);
const serviceQuestion = /^(?:where does (?:that|this) put (?:me|us)|which (?:description fits|(?:conclusion|assessment|result) is supported)|what (?:can (?:we|i) conclude|does (?:this|that) (?:show|mean))|is (?:this|it|the (?:temperature|clearance)) (?:within|inside) (?:the )?(?:specified |supplied )?(?:window|range|interval))\?$/;

// An observed drip is meaningful only at the prescribed fluid temperature.
// Keep the manual's interval separate from the temperature in the shop report.
function levelCheckReport(stem: string) {
  if (!/\b(?:automatic|transmission|atf)\b/.test(stem) || !/\blevel\b/.test(stem)
    || /\b(?:coolant|brake fluid|ambient|engine oil|engine temperature|another|previous|yesterday)\b/.test(stem)) return;
  const statements = workshopReport(stem);
  if (statements.some(s => s.role === "unconfirmed" || (s.role === "observation" && /\b(?:not|never|instead|before|after|earlier|later|didn't)\b/.test(s.text)))) return;
  const intent = statements.find(s => s.role === "question");
  if (!intent || !/\b(?:level|sign off|pass|valid|accept|recheck|repeat)\b/.test(intent.text)) return;
  const specifications = statements.filter(s => s.role === "specification");
  if (specifications.length !== 1 || !/\b(?:level|fill)\b/.test(specifications[0].text)) return;
  const range = [...specifications[0].text.matchAll(bounds)];
  if (range.length !== 1) return;
  const observations = statements.filter(s => s.role === "observation");
  const thermometer = new RegExp(String.raw`\b(?:scan tool (?:showed|read|reported)|(?:atf|fluid|transmission fluid)(?: temperature)? (?:read|was|measured)(?: at)?)\s+${value}\s*(${tempUnit})\b`, "g");
  const actual = observations.flatMap(s => [...s.text.matchAll(thermometer)]);
  if (!actual.length) return;
  const tempsInReport = observations.flatMap(s => [...s.text.matchAll(new RegExp(String.raw`${value}\s*(${tempUnit})\b`, "g"))]);
  return compareWindow(true, range, actual, { fluid: "ATF", uncertain: tempsInReport.length !== 1 });
}

export function transmissionServiceInquiry(stem: string, followUp?: string): ConsumerGuidance | undefined {
  const review = followUp === undefined && levelCheckReport(stem.toLowerCase());
  if (review) return review;
  const clauses = stem.toLowerCase().trim().replace(/[.!]$/, "").split(/\.\s+|;\s*/);
  const question = clauses.at(-1);
  if (question?.endsWith("?")) {
    if (!serviceQuestion.test(question)) return;
    clauses.pop();
  }
  const [spec, sample] = clauses;
  if (clauses.length > 2) return;
  const fluid = fluidLimit.exec(spec);
  const range = fluid ?? packLimit.exec(spec);
  if (!range) return;
  let observation = sample;
  if (followUp !== undefined) {
    if (sample) return;
    const linked = (fluid ? /^for (?:that|the) same level check, (.+)$/ : /^for (?:that|the) same clutch pack, (.+)$/)
      .exec(followUp.trim().toLowerCase().replace(/[.!]$/, ""));
    if (!linked) return;
    observation = linked[1];
  }
  const match = observation && (fluid ? fluidReading.exec(observation) : packReading.exec(observation) ?? packAtLocation.exec(observation));
  const fluidType = /\b(?:atf|transmission)\b/.test(spec) ? "ATF" : "UNSPECIFIED";
  return compareWindow(Boolean(fluid), [range], match ? [match] : [], { fluid: fluid ? fluidType : undefined });
}
