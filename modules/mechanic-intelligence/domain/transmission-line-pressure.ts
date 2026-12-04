import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { measurementRevision } from "./measurement-report";

const evidence = transmissionServiceEvidence.linePressure;
const sources = [
  { label: "Ford line-pressure test example", href: evidence.source.url },
  { label: "NIST pressure unit conversions", href: "https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9" },
];
const kPaPerUnit = { kpa: 1, mpa: 1000, bar: 100, psi: 6.894757 };
type Unit = keyof typeof kPaPerUnit;
const labels = { kpa: "kPa", mpa: "MPa", bar: "bar", psi: "psi" };
const amount = String.raw`((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)`;
const unit = String.raw`(kpa|mpa|bar|psig?)\b`;
const connector = String.raw`\s*(?:(?:read(?:s|ing)?|show(?:s|ed)?|indicates?|is|was|of|at|to)\s+|[:=]\s*)?`;
const lineContext = /\b(?:main[- ]line|line|hydraulic) pressure\b/;
const transmission = /\b(?:transmission|gearbox|transaxle|automatic|tranny|tcm|atf)\b/;
const otherCircuit = /\b(?:fuel|brake|steering|engine oil|cooler|clutch[- ](?:apply|feed)|secondary pulley|primary pulley) (?:line |port |rail )?pressure\b|\b(?:cooler|clutch[- ]apply|steering|brake|fuel) (?:port|tap|line)\b/;
const capture = /\b(?:same (?:test point|sample|snapshot|instant|frame|capture|time|operating point)|simultaneous(?:ly)?|taken together)\b/;
const mismatch = /\b(?:maybe|possibly|could be|other vehicle|different vehicle|different (?:time|gear|range|load|port|sample|temperature|run)s?|(?:not|weren't|wasn't) (?:at |in |from )?(?:the )?same|not simultaneous|later|earlier|yesterday|unsure|not sure|unknown (?:gear|port)|absolute|psia|vacuum|virtual gauge|calculated gauge|scan[- ]tool gauge)\b/;
const testScope = /\b(?:for (?:this|that|the same) (?:test|condition|sample|setup|operating point)s?)\b/;
const gearName = String.raw`(?:drive|reverse|park|neutral|[drpn]|[1-9](?:st|nd|rd|th))`;
const gearSetting = new RegExp(String.raw`\b(?:in|gear[:=]?) ${gearName}\b`);
const stableLoad = /\b(?:idle|stall|steady load|same load|steady throttle|\d+\s*rpm)\b/;
const rangeLabel = String.raw`(?:spec(?:ification)?|(?:allowed|acceptable|specified|service|gauge) (?:pressure )?range)`;
const interval = new RegExp(String.raw`\b${rangeLabel}(?: for (?:this|that|the same) (?:test|condition|sample|setup|operating point)s?)?${connector}${amount}\s*(?:${unit}\s*)?(?:to|through|[-–])\s*${amount}\s*${unit}`, "gi");
const control = String.raw`(?:calls?|calling) for|(?:commanded|requested|desired|target|command)(?: (?:main[- ]line |line )?pressure)?|(?:line )?pressure (?:target|command)`;
const gauge = String.raw`(?:mechanical |main[- ]line |line[- ]port )?(?:gauge|gage)(?: pressure| reading)?`;

function asPressure(raw: string, rawUnit: string) {
  const value = Number(raw.replaceAll(",", ""));
  const unit = rawUnit.toLowerCase().replace("psig", "psi") as Unit;
  return { value, unit, kPa: value * kPaPerUnit[unit] };
}

function observedPressure(text: string, label: string) {
  const pattern = new RegExp(String.raw`\b(?:${label})${connector}${amount}\s*${unit}(?![/\w])`, "gi");
  const hits = [...text.matchAll(pattern)];
  if (hits.length !== 1) return undefined;
  const [hit] = hits;
  const prefix = text.slice(0, hit.index).split(/[,;!?]|\.(?=\s)|\band\b/).at(-1) ?? "";
  if (/\b(?:never|not|without|no|didn't|did not|expected|estimated|supposed|spec calls for)\b/.test(prefix)) return undefined;
  const remainder = text.slice(hit.index + hit[0].length);
  if (/^\s*(?:to|through|or|[-–])\s*\d/.test(remainder)) return undefined;
  const result = asPressure(hit[1], hit[2]);
  return Number.isFinite(result.kPa) ? result : undefined;
}

function ask(question: string): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: "Confirm the transmission pressure comparison", detail: evidence.relationship, question, sources };
}

function conflictingConditions(text: string) {
  const gears = [...text.matchAll(new RegExp(String.raw`\b(?:in|gear[:=]?) (${gearName})\b`, "g"))].map(hit => hit[1][0]);
  const speeds = [...text.matchAll(/\b([\d,.]+)\s*rpm\b/g)].map(hit => Number(hit[1].replaceAll(",", "")));
  const temperatures = [...text.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:°|degrees?\s*)?\s*([cf])\b/g)].map(hit => hit[1] + hit[2]);
  return mismatch.test(text) || new Set(gears).size > 1 || new Set(speeds).size > 1 || new Set(temperatures).size > 1
    || (/\bcold\b/.test(text) && /\b(?:warm|hot)\b/.test(text))
    || (/\bidle\b/.test(text) && /\b(?:stall|full throttle|heavy load)\b/.test(text));
}

function magnitude(n: number, unit: Unit) {
  const value = Math.abs(n);
  const places = unit === "mpa" || unit === "bar" ? 4 : 2;
  const rounded = Number(value.toFixed(places));
  return value > 0 && rounded === 0 ? `<${10 ** -places}` : String(rounded);
}

export function transmissionLinePressure(stem: string, prior?: string): ConsumerGuidance | undefined {
  const previous = prior?.split(/(?:^|\s)A[.)]\s+/i)[0].toLowerCase();
  const contextual = (s: string) => lineContext.test(s) && transmission.test(s);
  if (otherCircuit.test(stem) || !(contextual(stem) || (previous && contextual(previous)
    && /\b(?:gauge|gage|target|command|requested|sample|snapshot|line pressure|spec|range|specification)\b/.test(stem)))) return undefined;
  const revised = measurementRevision(stem)?.text;
  // Carry a value across turns only when the driver explicitly identifies the
  // same sample. A revision starts a new measurement record.
  const isSameTestRange = testScope.test(stem) && [...stem.matchAll(interval)].length === 1
    && !observedPressure(stem, control) && !observedPressure(stem, gauge);
  const suppliesMissingReading = previous && capture.test(stem) && (
    (observedPressure(previous, control) && !observedPressure(previous, gauge) && !observedPressure(stem, control) && observedPressure(stem, gauge))
    || (observedPressure(previous, gauge) && !observedPressure(previous, control) && !observedPressure(stem, gauge) && observedPressure(stem, control))
  );
  const confirmation = previous && contextual(previous) && !otherCircuit.test(previous) && !revised
    && (isSameTestRange || suppliesMissingReading || (capture.test(stem) && !/\b(?:psig?|bar|mpa|kpa)\b/.test(stem)));
  const text = revised ?? (confirmation ? previous + ". " + stem : stem);
  if (conflictingConditions(text) || /\b(?:no|without|never|not|unverified) (?:a |the )?(?:mechanical |main[- ]line )?(?:pressure )?(?:gauge|reading|command|target)\b/.test(text))
    return ask("Can you share the commanded pressure and physical main-line gauge reading from the same operating point and corresponding circuit, with their units?");
  const target = observedPressure(text, control);
  const actual = observedPressure(text, gauge);
  const ranges = [...text.matchAll(interval)];
  if (!actual) return ask("What did a physical gauge at the transmission main-line port read, and in which units? A scan-tool value may represent a command or a sensor.");
  if (!target && ranges.length !== 1) return ask("What pressure target did the controller request, or what gauge range does the service procedure specify for this test? A percentage or solenoid current alone cannot establish the target pressure.");
  const conditions = text.split(/(?<=[!?;])|\.(?=\s)|[,—]\s*(?=(?:what|how|does|is|can|should)\b)/).filter(clause => !clause.trimEnd().endsWith("?"))
    .join(" ");
  const hasConditions = (gearSetting.test(conditions) || /\bsame gear\b/.test(conditions)) && stableLoad.test(conditions);
  if (!hasConditions || (target && !capture.test(conditions)))
    return ask("Were these readings taken together in the same selected gear and load, at the fluid temperature specified for the test?");
  const requestedUnit = /\bin (kpa|mpa|bar|psi)\b/.exec(text)?.[1] as Unit | undefined;
  const display = requestedUnit ?? actual.unit;
  const diff = target ? (actual.kPa - target.kPa) / kPaPerUnit[display] : undefined;
  const delta = diff === undefined ? "" : Math.abs(diff) < 1e-9 ? "The gauge matches the pressure command."
    : `The gauge is ${magnitude(diff, display)} ${labels[display]} ${diff < 0 ? "below" : "above"} the command.`;
  const [range] = ranges;
  const applicable = range && testScope.test(range[0]);
  if (ranges.length === 1 && applicable) {
    const low = asPressure(range[1], range[2] ?? range[4]);
    const high = asPressure(range[3], range[4]);
    if (![low.kPa, high.kPa].every(Number.isFinite) || low.kPa >= high.kPa) return ask("What are the lower and upper gauge limits in the applicable transmission procedure?");
    const under = (low.kPa - actual.kPa) / kPaPerUnit[display];
    const over = (actual.kPa - high.kPa) / kPaPerUnit[display];
    const position = under > 1e-9 ? `${magnitude(under, display)} ${labels[display]} below` : over > 1e-9 ? `${magnitude(over, display)} ${labels[display]} above` : "within";
    return { urgency: "UNDETERMINED", title: `Gauge pressure is ${position} the supplied range`,
      detail: [delta, `The gauge read ${actual.value} ${labels[actual.unit]}. The supplied interval is ${low.value} ${labels[low.unit]} to ${high.value} ${labels[high.unit]} for this operating point.`].filter(Boolean).join(" "),
      nextChecks: [under > 1e-9 || over > 1e-9
        ? "Verify the port, fluid temperature and gauge setup against the transmission procedure. If the deviation repeats, follow the unit’s hydraulic and pressure-control checks and repeat the same comparison after repair."
        : "This operating point meets the supplied range. If a shift complaint persists, review the measurements at the gear and load where the symptom occurs."], sources };
  }
  return { urgency: "UNDETERMINED", title: "Compare delivered transmission pressure with its service range",
    detail: [delta, "A command-to-gauge difference alone cannot identify a failed component or establish a pressure fault."].filter(Boolean).join(" "),
    question: "What gauge pressure range does the service information give for this gear, load and fluid temperature?", sources };
}
