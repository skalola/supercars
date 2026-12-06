import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementRevision, measurementStatements } from "./measurement-report";
import { valveMotionEvidence as evidence } from "./valve-motion-evidence";

const lash = /\b(?:valve (?:lash|clearance)|tappet clearance|(?:intake|exhaust|mechanical|solid) lash)\b/;
const hydraulic = /\b(?:hydraulic (?:valve |roller )?(?:lifters?|tappets?|lash adjusters?)|(?:lifter|plunger) preload)\b/;
const number = String.raw`(\d+(?:\.\d+)?|\.\d+)`;
const unit = String.raw`(mm|millimet(?:er|re)s?|inch(?:es)?|in)\b(?![/\w])`;
const quantity = number + String.raw`\s*` + unit;
const separator = String.raw`\s*(?:(?:is|was|of|at)\s+|[:=]\s*)?`;
const bounds = new RegExp(String.raw`\b(?:(?:cold|hot|warm|intake|exhaust|lifter|valve|lash|preload)\s+)*(?:spec(?:ification)?|range)(?: for (?:this|the same) (?:valve|lifter|test))?${separator}${number}\s*(?:${unit}\s*)?(?:to|through|-)\s*${quantity}`, "g");
const measuredLash = new RegExp(String.raw`\b(?:measured (?:valve )?(?:lash|clearance|gap)|(?:lash|clearance|gap) measured|measured|actual lash)${separator}${quantity}`, "g");
const measuredPreload = new RegExp(String.raw`\b(?:measured (?:plunger (?:travel|displacement)|preload)|(?:plunger (?:travel|displacement)|preload) measured)${separator}${quantity}`, "g");
const blade = new RegExp(String.raw`(?<![\d.\-])${quantity}\s+(?:(?:feeler )?(?:blade|gauge)\s+)(fits?|passes|does not fit|doesn't fit|won't fit|will not fit|no-go)\b`, "g");
const doubtful = /\b(?:maybe|might|possibly|uncertain|unsure|unknown|not|never|without|didn['’]t|wasn['’]t|couldn['’]t|if|off (?:the )?base circle|(?:opening|closing) ramp|overlap|different|estimated|estimate|another|other (?:valve|cylinder|engine)|either|instead|hypothetical|unverified|previous test|new test)\b/;
const ambiguousRecord = (text: string) => doubtful.test(text.replace(/\b(?:does not|doesn't|will not|won't) fit\b/g, "no-go"));

type Source = "lash" | "preload" | "seating" | "compensation";
function answer(method: Source, title: string, detail: string, question?: string, extra?: Source): ConsumerGuidance {
  const sources = (extra ? [method, extra] : [method]).map(key => {
    const ref = evidence[key].source;
    return { label: ref.publisher + " valvetrain reference", href: ref.url };
  });
  return { urgency: "UNDETERMINED", title, detail, question, sources };
}

const rounded = (value: number) => Number(value.toFixed(9));
const inMm = (value: string, unit: string) => rounded(convertWorkshopLength(Number(value), unit.startsWith("m") ? "mm" : "in"));

type Reading = { low: number; high: number; exact: boolean };
function measuredInterval(report: string, preload: boolean): Reading | undefined {
  const readings = [...report.matchAll(preload ? measuredPreload : measuredLash)];
  const blades = [...report.matchAll(blade)];
  if (readings.length === 1 && !blades.length) {
    const [hit] = readings;
    if (/^\s*(?:to|or|through|-|±)\s*[.\d]/.test(report.slice(hit.index + hit[0].length))) return;
    const value = inMm(hit[1], hit[2]);
    if (Number.isFinite(value)) return { low: value, high: value, exact: true };
  }
  if (preload || readings.length || !blades.length) return;
  let low = 0;
  let high = Infinity;
  for (const hit of blades) {
    const value = inMm(hit[1], hit[2]);
    if (!Number.isFinite(value) || value <= 0) return;
    if (/^(?:fit|pass)/.test(hit[3])) low = Math.max(low, value);
    else high = Math.min(high, value);
  }
  if (low < high) return { low, high, exact: false };
}

export function valveLashGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = earlier?.split(/(?:^|\s)A[.)]\s+/i)[0].toLowerCase() ?? "";
  const revision = measurementRevision(stem);
  const sameTest = /\b(?:this same|the same|that same|that|same) (?:valve|test|lifter)\b/.test(stem);
  const onlySpec = !!prior && [...stem.matchAll(bounds)].length === 1
    && /^(?:(?:the|cold|hot|warm|intake|exhaust|lifter|preload|valve|lash)\s+)*(?:spec(?:ification)?|range)\b/.test(stem);
  const carry = !revision && (sameTest || onlySpec) && !ambiguousRecord(stem) && (lash.test(prior) || hydraulic.test(prior));
  const text = carry ? prior + ". " + stem : revision?.text ?? stem;
  const context = carry ? text : stem;
  const preload = hydraulic.test(context);
  if (!preload && !lash.test(context)) return undefined;
  if (/\b(?:steering gear|differential|pinion|valve guide|valve stem clearance)\b/.test(context)) return undefined;
  const method = preload ? "preload" : "lash";
  const clarify = () => answer(method, preload ? "Confirm how preload was measured" : "Match the valve lash measurement to its specification",
    evidence[method].relationship, preload
      ? "What was the measured plunger travel from zero lash on the base circle, and what range applies to this lifter? Adjuster turns depend on the procedure and geometry."
      : "Which valve was checked on the base circle, at what engine temperature, and what measured clearance and service range apply to that same valve?");
  if (preload && lash.test(context) && /\b(?:versus|vs|difference between)\b/.test(text)) {
    return answer("lash", "Mechanical lash and hydraulic preload measure different things",
      evidence.lash.relationship + " " + evidence.preload.relationship, undefined, "preload");
  }
  if (!preload && !/\d/.test(text) && /\b(?:tight|zero clearance|off (?:its|the) seat)\b/.test(text)) {
    return answer("seating", "Check clearance and valve seating separately", evidence.seating.relationship,
      "What clearance did the shop measure at the specified temperature, and did a leakage test identify the same valve?");
  }
  if (preload && !/\bmeasured\b/.test(text) && /\b(?:bleed[- ]?(?:down|off)|cold (?:start|misfire)|holds? .*off (?:its|the) seat)\b/.test(text)) {
    return answer("compensation", "Check whether the valve seats during the complaint",
      evidence.compensation.relationship, "Which cylinder is affected, and does the sealing or misfire result change as the engine warms?");
  }
  const report = measurementStatements(text);
  const ranges = [...report.matchAll(bounds)];
  if (ranges.some(hit => /^\s*(?:or|to|through|±|-)\s*[.\d]/.test(report.slice(hit.index + hit[0].length)))) return clarify();
  // A cold intake specification cannot supply the conditions of the actual measurement.
  const setup = report.replace(bounds, "");
  const valves = new Set(report.match(/\b(?:intake|exhaust)\b/g));
  const temperatures = new Set(report.match(/\b(?:cold|hot|warm)\b/g));
  const cylinders = new Set([...report.matchAll(/\bcyl(?:inder)?\s*#?\s*(\d+)\b/g)].map(hit => hit[1]));
  const base = /\b(?:on|at) (?:its |the |cam(?:'s)? )?base circle\b/.test(setup);
  if (!base || ambiguousRecord(report) || cylinders.size > 1 || temperatures.size > 1 || valves.size > 1) return clarify();
  const setupConfirmed = preload
    ? /\b(?:from|beyond|after) zero lash\b/.test(setup) && !/\b(?:mechanical|solid) (?:lash|lifter|tappet)\b/.test(report)
    : /\b(?:cold|warm|hot)\b/.test(setup) && /\b(?:intake|exhaust)\b/.test(setup);
  if (!setupConfirmed) return clarify();
  const interval = measuredInterval(report, preload);
  if (!interval) return clarify();
  if (!ranges.length && !interval.exact) {
    const limits = [interval.low > 0 ? `at least ${interval.low} mm` : "", Number.isFinite(interval.high) ? `less than ${interval.high} mm` : ""].filter(Boolean);
    return answer("lash", "Use the limits established by the blades", `The clearance is ${limits.join(" and ")}. A sealing test can check whether the valve closes fully.`,
      "What range does the procedure specify for this valve and temperature?");
  }
  if (!ranges.length) return answer(method, preload ? "Confirm the preload range for this lifter" : "Match the valve lash measurement to its specification",
    evidence[method].relationship, preload ? "What installed preload range does the manufacturer give for this lifter?"
      : "What service range does the manual give for that valve at the measured temperature?");
  if (ranges.length !== 1) return clarify();
  const [range] = ranges;
  const wrongReference = preload ? /\b(?:lash|valve clearance) (?:spec|range)\b/ : /\b(?:lifter|preload) (?:spec|range)\b/;
  if (wrongReference.test(range[0]) || /\b(?:no|without) (?:actual |measured )?(?:reading|measurement|cold check|hot check)\b/.test(report)) return clarify();
  const low = inMm(range[1], range[2] ?? range[4]);
  const high = inMm(range[3], range[4]);
  if (!Number.isFinite(high) || low >= high) return clarify();
  const displayUnit = range[4].startsWith("m") ? "mm" : "in";
  const display = (mm: number) => rounded(convertWorkshopLength(mm, "mm", displayUnit === "mm" ? "mm" : "in"));
  const subject = preload ? "Hydraulic preload" : "Valve lash";
  const below = interval.high < low || (!interval.exact && interval.high === low);
  const above = interval.low > high;
  const within = interval.low >= low && interval.high <= high;
  if (!below && !above && !within) return answer(method, "The blade evidence overlaps a service limit",
    "The measured bounds include both acceptable and out-of-range clearances. A closer go/no-go pair can distinguish them.");
  const position = within ? "within" : below ? "below" : "above";
  const distance = !within && interval.exact ? `${display(below ? low - interval.high : interval.low - high)} ${displayUnit} ` : "";
  const title = `${subject} is ${distance}${position} the supplied range`;
  const reference = `The supplied range is ${display(low)}–${display(high)} ${displayUnit}. `;
  if (within) return answer(method, title, reference + "This result is consistent with the stated clearance or preload. If the symptom persists, verify valve motion and sealing on the affected cylinder.");
  if (!preload && below) return answer(method, title, reference + evidence.seating.relationship, undefined, "seating");
  const detail = preload
    ? below ? "Too little plunger preload can allow valvetrain noise." : "Excess preload can impair seating if the plunger runs out of travel. Verify actual valve sealing."
    : "Excess free play takes up part of the opening motion and can produce tapping. Verify the measurement and inspect the motion path.";
  return answer(method, title, reference + detail);
}
