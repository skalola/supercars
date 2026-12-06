import type { ConsumerGuidance } from "./consumer-guidance";
import { asPressure, pressureAmount, pressureText, pressureUnit } from "./line-pressure-observations";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";

const sources = [{ label: "Sonnax clutch-port and line-pressure comparison", href: transmissionServiceEvidence.clutchApply.source.url }];
const clutch = String.raw`(?:[ckb]-?\d{1,2}|forward|direct|reverse|overdrive|[1-9](?:st|nd|rd|th))`;
const point = /^(?:during|at) (?:the |a )?(?:(?:[1-9]\s*(?:-|to)\s*[1-9]) (?:upshift|downshift|shift|flare)|(?:reported |affected )?(?:shift flare|flare|shift))[, :]\s*/i;
const linkedPoint = /^(?:at|for|during) (?:that|the) same (?:shift point|point in the shift|point in the flare)[,:]?\s+/i;
const magnitude = String.raw`${pressureAmount}\s*${pressureUnit}`;
const portFirst = new RegExp(String.raw`^(?:at|on) (?:the )?(${clutch})(?: clutch)? (?:apply )?(?:port|tap),? (?:the )?(?:gauge|transducer) (?:read|showed|measured) ${magnitude}$`, "i");
const gauge = new RegExp(String.raw`^(?:the )?(${clutch})(?: clutch)? (?:apply )?(?:port|tap) (?:gauge|transducer) (?:read|reads|was|measured) ${magnitude}$`, "i");
const lineGauge = new RegExp(String.raw`^(?:the )?(?:main[- ]line|line) (?:port )?(?:gauge|transducer) (?:read|reads|was|measured) ${magnitude}$`, "i");
const lineNormal = /^(?:(?:the shop said|the) )?(?:main[- ]line|line) pressure (?:was|is|looked) (?:normal|in spec|within spec)$/i;
const command = new RegExp(String.raw`^(?:the )?(${clutch})(?: clutch)? (?:apply )?pressure (?:command|target) (?:was|is) ${magnitude}$`, "i");
const range = new RegExp(String.raw`^(?:the )?(${clutch})(?: clutch)? apply (?:range|specification|spec)( for (?:this|that) (?:shift )?point)? (?:is|was) ${pressureAmount}\s*(?:${pressureUnit}\s*)?(?:to|through|[-–])\s*${magnitude}$`, "i");
const fraction = new RegExp(String.raw`^(?:the )?(${clutch})(?: clutch)? apply minimum( for (?:this|that) (?:shift )?point)? (?:is|was) (\d+(?:\.\d+)?)% of (?:main[- ]line|line) pressure$`, "i");
const askedClutch = new RegExp(String.raw`\b(${clutch})(?: clutch)? (?:apply )?pressure\b`, "i");
const asksApply = /\b(?:apply pressure|clutch pressure|clutch (?:got|gets|is getting|getting|received|has) (?:enough |adequate )?pressure)\b/i;
const pressureSubject = String.raw`(?:the |my )?(?:(?:${clutch})(?: clutch)? (?:apply )?pressure|clutch (?:apply )?pressure|apply pressure)`;
const specQuestion = new RegExp(String.raw`^(?:(?:did|does) ${pressureSubject} meet (?:the )?(?:supplied )?(?:spec(?:ification)?|range)|(?:is|was) ${pressureSubject} (?:ok(?:ay)?|adequate|normal|in range|within (?:the )?(?:spec(?:ification)?|range)))(?: at (?:that|this) (?:shift )?point)?\?$`, "i");
const sufficient = /^(?:(?:is|was) (?:the|my) clutch getting|does (?:that|this) mean (?:the|my) clutch (?:is getting|got)|did (?:the|my) clutch (?:get|receive)) (?:enough|adequate) pressure\?$/i;
const nameOf = (name: string) => name.replace("-", "").toUpperCase();
type Pressure = ReturnType<typeof asPressure>;
type Limit = { low: Pressure; high: Pressure } | { percent: number };
type Sample = { apply?: Pressure; line?: Pressure; limit?: Limit; paired: boolean; lineReported: boolean; commanded: boolean };

function answer(title: string, detail: string, question?: string): ConsumerGuidance {
  return { title, detail, question, sources, urgency: "UNDETERMINED" };
}

// Consume the full observation. A value from a commanded, unlabelled or different port cannot become clutch feedback.
function readField(sample: Sample, field: string, target: string, linked: boolean): boolean {
  if (lineNormal.test(field)) { sample.lineReported = true; return true; }
  const line = lineGauge.exec(field);
  if (line && !sample.line) {
    sample.line = asPressure(line[1], line[2]);
    return Number.isFinite(sample.line.kPa);
  }
  const desired = command.exec(field);
  if (desired && nameOf(desired[1]) === target) { sample.commanded = true; return true; }
  const actual = gauge.exec(field) ?? portFirst.exec(field);
  if (actual && !sample.apply && nameOf(actual[1]) === target) {
    sample.apply = asPressure(actual[2], actual[3]);
    return Number.isFinite(sample.apply.kPa);
  }
  const interval = range.exec(field);
  if (interval && !sample.limit && (linked || interval[2]) && nameOf(interval[1]) === target) {
    const low = asPressure(interval[3], interval[4] ?? interval[6]), high = asPressure(interval[5], interval[6]);
    if (!Number.isFinite(high.kPa) || !(low.kPa < high.kPa)) return false;
    sample.limit = { low, high };
    return true;
  }
  const relative = fraction.exec(field);
  if (relative && !sample.limit && (linked || relative[2]) && nameOf(relative[1]) === target) {
    const percent = Number(relative[3]);
    if (!(percent > 0 && percent <= 100)) return false;
    sample.limit = { percent };
    return true;
  }
  return false;
}

const pairedPrefix = /^(?:same (?:sample|instant)|simultaneous readings):\s*/i;
function readPair(sample: Sample, field: string, target: string) {
  const pair = field.replace(pairedPrefix, "").split(/, | and /i);
  if (pair.length !== 2 || !pair.some(value => lineGauge.test(value)) || !pair.some(value => gauge.test(value))) return false;
  return pair.every(value => readField(sample, value, target, false));
}

export function clutchApplyInquiry(report: string, question: string, followUp?: string): ConsumerGuidance | undefined {
  if (!asksApply.test(question) && !askedClutch.test(question)) return;
  if (!/\b(?:clutch|main[- ]line|line pressure|apply range|pressure command|pressure target)\b/i.test(report)) return;
  // A complete new record after a symptom-only report needs no values from the old report.
  if (followUp && !point.test(report) && point.test(followUp.trim())) {
    report = followUp.trim().replace(/[.!]$/, "");
    followUp = undefined;
  }
  const named = askedClutch.exec(question)?.[1];
  const reportedNames = [...report.matchAll(new RegExp(String.raw`\b(${clutch}) (?:clutch (?:port|tap)|apply (?:port|range|minimum)|pressure command)\b`, "gi"))];
  const names = new Set(reportedNames.map(match => nameOf(match[1])));
  const target = named ? nameOf(named) : names.size === 1 ? [...names][0] : undefined;
  const getRecord = (detail: string) => answer("Check the clutch pressure during the shift", detail,
    `What did the shop measure at ${target ? 'the ' + target : 'the applying clutch'} port at the point of the flare, and what pressure does the procedure specify there?`);
  if (/\b(?:prove|confirm|verify)\b.*\b(?:hold(?:s|ing)? torque|torque capacity)\b/i.test(question)) {
    return answer("Clutch pressure alone cannot verify torque capacity", "A port reading describes the hydraulic circuit at one instant. Compare the shift speed or slip trace under the specified load with the pressure trace before judging clutch holding capacity.");
  }
  if (!specQuestion.test(question) && !sufficient.test(question)) {
    return getRecord("The pressure record applies only to its named circuit and shift point. A conclusion about another phase needs measurements and a specification for that phase.");
  }
  if (/(?:\s|\d)mPa\b/.test(report + " " + (followUp ?? ""))) return getRecord("Confirm the pressure unit in the original record. Millipascals and megapascals differ by a factor of a billion.");
  if (!target || !point.test(report)) return getRecord("Main-line pressure measures the supply. To evaluate the clutch, identify the applying element and its test point for the affected shift.");
  let sample: Sample = { paired: false, lineReported: false, commanded: false };
  const fields = report.replace(point, "").split(/\.\s+|;\s*/);
  for (const field of fields) {
    if (pairedPrefix.test(field)) {
      if (!readPair(sample, field, target)) return getRecord("The reported pair must identify the line port and the affected clutch port in one capture.");
      sample.paired = true;
    } else if (!readField(sample, field, target, false)) return getRecord("The report does not establish one matching clutch measurement and specification for this shift point.");
  }
  if (followUp) {
    const update = followUp.trim().replace(/[.!]$/, "");
    const field = update.replace(linkedPoint, "");
    if (linkedPoint.test(update) && pairedPrefix.test(field) && !sample.paired && sample.limit && "percent" in sample.limit) {
      // Replace both readings together. Only the specification for this shift point carries over.
      sample = { ...sample, apply: undefined, line: undefined, paired: true };
      if (!readPair(sample, field, target)) return getRecord("Supply both physical port readings from one shift capture.");
    } else if (!linkedPoint.test(update) || !field.split(/\.\s+|;\s*/).every(part => readField(sample, part, target, true))) {
      return getRecord("The follow-up must identify the same clutch and the same point in the affected shift.");
    }
  }
  if (!sample.apply) {
    return getRecord(sample.commanded ? "The command describes the controller's target. Actual pressure in the clutch circuit still needs to be measured."
      : sample.lineReported || sample.line ? "The main-line result describes the supply. It cannot establish what pressure reached the clutch during the flare."
      : "The report does not include a physical clutch-port pressure reading.");
  }
  const reading = `The ${target} port measured ${pressureText(sample.apply)}.`;
  if (!sample.limit) return answer("Check the clutch-port specification", reading, `What apply-pressure range or minimum does the procedure give for ${target} at that same shift point?`);
  let position: "below" | "above" | "within";
  let requirement: string;
  if ("percent" in sample.limit) {
    if (!sample.paired || !sample.line || sample.line.kPa <= 0) return answer("Match the line and clutch captures", reading, "What did the line and clutch gauges read together at that shift point?");
    const percent = 100 * sample.apply.kPa / sample.line.kPa;
    position = percent < sample.limit.percent - 1e-9 ? "below" : "within";
    requirement = `That is ${Number(percent.toPrecision(6))}% of the simultaneous line reading of ${pressureText(sample.line)}. The supplied minimum is ${sample.limit.percent}%.`;
  } else {
    const { low, high } = sample.limit;
    position = sample.apply.kPa < low.kPa - 1e-9 ? "below" : sample.apply.kPa > high.kPa + 1e-9 ? "above" : "within";
    requirement = `The supplied range for that point is ${pressureText(low)} to ${pressureText(high)}.`;
  }
  const result = position === "within" ? "meets the supplied specification" : `is ${position} the supplied specification`;
  return answer(`${target} apply pressure ${result}`, `${reading} ${requirement} ${position === "within"
    ? "This verifies pressure at the sampled instant. The pressure rise over the shift and the clutch’s ability to hold torque still need separate evidence."
    : "Confirm the trace against the procedure for this transmission before assigning the deviation to a valve, seal or clutch."}`);
}
