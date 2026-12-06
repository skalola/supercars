import { measurementQuestionStart, splitMeasurementInquiry } from "./measurement-report";

export const kPaPerUnit = { kpa: 1, mpa: 1000, bar: 100, psi: 6.894757 };
export type PressureUnit = keyof typeof kPaPerUnit;
export const pressureUnitLabels = { kpa: "kPa", mpa: "MPa", bar: "bar", psi: "psi" } as const;
export const pressureAmount = String.raw`((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)`;
export const pressureUnit = String.raw`(kpa|mpa|bar|psig?)\b`;
const connector = String.raw`\s*(?:(?:read(?:s|ing)?|show(?:s|ed)?|was reading|registered|indicates?|is|was|of|at|to)\s+|[:=]\s*)?`;
export const lineContext = /\b(?:main[- ]line|line|hydraulic) pressure\b/;
export const transmission = /\b(?:transmission|gearbox|transaxle|automatic|tranny|tcm|atf)\b/;
export const otherCircuit = /\b(?:fuel|brake|steering|engine oil|cooler|clutch[- ](?:apply|feed)|secondary pulley|primary pulley) (?:line |port |rail )?pressure\b|\b(?:cooler|clutch[- ]apply|steering|brake|fuel) (?:port|tap|line)\b/;
const capture = /\b(?:same (?:test point|sample|snapshot|instant|frame|capture|time|operating point)|simultaneous(?:ly)?|taken together)\b/;
const mismatch = /\b(?:maybe|possibly|could be|other vehicle|different vehicle|different (?:time|gear|range|load|port|sample|temperature|run)s?|(?:not|weren't|wasn't) (?:at |in |from )?(?:the )?same|not simultaneous|later|earlier|yesterday|unsure|not sure|not in (?:drive|park|neutral|reverse)|unknown (?:gear|port|temperature)|(?:temperature|gear|port) (?:was |is )?(?:unknown|unrecorded)|absolute|psia|vacuum|virtual gauge|calculated gauge|scan[- ]tool gauge)\b/;
const testScope = /\b(?:for (?:this|that|the same) (?:test|condition|sample|setup|operating point)s?)\b/;
const gearName = String.raw`(?:drive|reverse|park|neutral|[drpn]|[1-9](?:st|nd|rd|th))`;
const gearSetting = new RegExp(String.raw`\b(?:in|gear[:=]?) ${gearName}\b`);
const stableLoad = /\b(?:idle|stall|steady load|same load|steady throttle|\d+\s*rpm)\b/;
const rangeLabel = String.raw`(?:spec(?:ification)?|(?:allowed|acceptable|specified|service|gauge) (?:pressure )?range)`;
const interval = new RegExp(String.raw`\b${rangeLabel}(?: for (?:this|that|the same) (?:test|condition|sample|setup|operating point)s?)?${connector}${pressureAmount}\s*(?:${pressureUnit}\s*)?(?:to|through|[-–])\s*${pressureAmount}\s*${pressureUnit}`, "gi");
const control = String.raw`(?:calls?|calling) for|(?:commanded|requested|desired|target|command)(?: (?:main[- ]line |line )?pressure)?|(?:line )?pressure (?:target|command)`;
const gauge = String.raw`(?:physical |mechanical |main[- ]line |line[- ]port )?(?:gauge|gage)(?: pressure| reading)?`;

export function asPressure(raw: string, rawUnit: string) {
  const value = Number(raw.replaceAll(",", ""));
  const unit = rawUnit.toLowerCase().replace("psig", "psi") as PressureUnit;
  return { value, unit, kPa: value * kPaPerUnit[unit] };
}

function observedPressure(text: string, label: string) {
  // A technician may give selector range and speed between the instrument and its reading.
  // Limit this to operating conditions so another instrument cannot supply the value.
  const operatingQualifier = String.raw`(?:\s+(?:in ${gearName}|at (?:idle|stall|[\d,]+\s*rpm))\b){0,2}`;
  const pattern = new RegExp(String.raw`\b(?:${label})${operatingQualifier}${connector}${pressureAmount}\s*${pressureUnit}(?![/\w])`, "gi");
  const hits = [...text.matchAll(pattern)];
  if (hits.length !== 1) return undefined;
  const [hit] = hits;
  const prefix = text.slice(0, hit.index).split(/[,;!?]|\.(?=\s)|\band\b/).at(-1) ?? "";
  if (/\b(?:never|not|without|no|didn['’]t|did not|expected|estimated|supposed|spec calls for)\b/.test(prefix)) return undefined;
  if (label === gauge && /\b(?:virtual|calculated|scan[- ]tool|scanner|simulated)\b/.test(prefix)) return undefined;
  const remainder = text.slice(hit.index + hit[0].length);
  if (/^\s*(?:was |is )?(?:only |merely )?(?:an? )?(?:estimate|prediction|simulation|simulated|calculated)\b/.test(remainder)) return undefined;
  if (/^\s*(?:(?:to|through|or|[-–])\s*\d|(?:absolute|per\b|on (?:the )?scan(?:ner| tool)))|^\//.test(remainder)) return undefined;
  const result = asPressure(hit[1], hit[2]);
  return Number.isFinite(result.kPa) ? result : undefined;
}

function conflictingConditions(text: string) {
  const gears = [...text.matchAll(new RegExp(String.raw`\b(?:in|gear[:=]?) (${gearName})\b`, "g"))].map(hit => hit[1][0]);
  const speeds = [...text.matchAll(/\b([\d,.]+)\s*rpm\b/g)].map(hit => Number(hit[1].replaceAll(",", "")));
  const temperatures = [...text.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:°|degrees?\s*)?\s*([cf])\b/g)].map(hit => hit[1] + hit[2]);
  return mismatch.test(text) || new Set(gears).size > 1 || new Set(speeds).size > 1 || new Set(temperatures).size > 1
    || (/\bcold\b/.test(text) && /\b(?:warm|hot)\b/.test(text))
    || (/\bidle\b/.test(text) && /\b(?:stall|full throttle|heavy load)\b/.test(text));
}


const proposed = /\b(?:if|suppose|hypothetical\w*|might|maybe|unless|expect(?:ed)?|would|should|will|future|plan(?:ned)? to|told to|aim for)\b/i;
const rangeRequest = /\b(?:acceptable|within (?:spec|range)|in spec|passes?|fail(?:ed)?|meets? (?:the )?(?:spec|range))\b/i;
const deliveryRequest = /\b(?:enough|adequate|required|sufficient|supply|deliver|maintain|sustain|capacity)\b[^.?!]{0,65}\b(?:flow|volume|under (?:heavy |full )?load|at (?:heavy|full) load)\b/i;

export function readLinePressureFacts(text: string) {
  const parts = splitMeasurementInquiry(text.toLowerCase());
  const questions = parts.filter(part => part.endsWith("?") || measurementQuestionStart.test(part));
  const reports = parts.filter(part => !questions.includes(part));
  const statements = reports
    .flatMap(part => part.split(";")).filter(part => !/^\s*(?:if|suppose|unless)\b/i.test(part))
    .flatMap(part => part.split(/\s+but\s+|,\s+(?=(?:next|expect|if|we will|we plan|should)\b)/))
    .filter(part => !proposed.test(part)).join("; ");
  const deniesGauge = /\b(?:no|without|unverified|never (?:used|connected|attached)) (?:a |the )?(?:physical |mechanical )?(?:gauge|gage)\b|\b(?:gauge|gage) (?:was |is )?(?:never|not) (?:verified|used|attached|connected)\b/.test(statements);
  const deniesTarget = /\b(?:no|without) (?:saved |recorded |a )?(?:pressure )?(?:target|command)\b/.test(statements);
  const gaugeReading = deniesGauge ? undefined : observedPressure(statements, gauge);
  const command = deniesTarget ? undefined : observedPressure(statements, control);
  const ranges = [...statements.matchAll(interval)];
  const range = ranges.length === 1 && testScope.test(ranges[0][0]) ? ranges[0] : undefined;
  const suppliedRange = range ? { low: asPressure(range[1], range[2] ?? range[4]), high: asPressure(range[3], range[4]) } : undefined;
  return { command, gauge: gaugeReading, suppliedRange, hasRange: ranges.length > 0,
    matchedSample: capture.test(statements), conflicting: conflictingConditions(reports.join(" ")),
    hasOperatingPoint: (gearSetting.test(statements) || /\bsame gear\b/.test(statements)) && stableLoad.test(statements),
    intent: questions.some(part => deliveryRequest.test(part)) ? "DELIVERY_CAPACITY" as const
      : questions.some(part => rangeRequest.test(part)) ? "ACCEPTABILITY" as const : "INTERPRET_PRESSURE" as const };
}

export type ReportedPressure = { value: number; unit: typeof pressureUnitLabels[PressureUnit] };

export function publicReading(reading: ReturnType<typeof observedPressure>): ReportedPressure | undefined {
  return reading && { value: reading.value, unit: pressureUnitLabels[reading.unit] };
}

export function pressureText(reading: NonNullable<ReturnType<typeof observedPressure>>) {
  return reading.value + " " + pressureUnitLabels[reading.unit];
}
