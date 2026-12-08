import { labeledWorkshopReading } from "./labeled-workshop-reading";
import type { ConsumerGuidance } from "./consumer-guidance";

type Result = Pick<ConsumerGuidance, "title" | "detail" | "question">;
const decimal = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)`;

// Only the instrument's declared convention assigns a direction to a sign.
function agreesWithConvention(value: number, declaredSign: string) {
  return (value > 0) === (declaredSign === "positive");
}

const toeConvention = /^(?:(?:(?:an?|the|my|our|this) )?(?:(?:(front|rear) )?alignment (?:report|sheet|rack|printout)|aligner|printout) (?:uses |(?:says|shows|defines) (?:that )?))?(positive|negative)(?: (?:values?|toe))? (?:for|means|is|as) toe[ -](in|out)(?: on both sides)?$/;
function readToeConvention(text: string) {
  text = text.replace(/^(?:the |my |this )?(?:legend|printout|report) (?:says|shows) (?:that )?/, "");
  const declared = /^(?:(?:an?|the|my|our) )?(?:(front|rear) )?alignment (?:report|sheet|rack|printout) (?:calls|labels|marks) toe[ -](in|out) (positive|negative)(?: on both (?:wheels|sides))?$/.exec(text);
  if (declared) return { axle: declared[1], sign: declared[3], direction: declared[2] };
  const forward = toeConvention.exec(text);
  if (forward) return { axle: forward[1], sign: forward[2], direction: forward[3] };
  const reverse = /^toe[ -](in|out) (?:is|means) (positive|negative)(?: on (?:this|the|my) (?:report|printout|alignment sheet))?$/.exec(text);
  if (reverse) return { axle: undefined, sign: reverse[2], direction: reverse[1] };
}

const wheelLabel = "(?:(?:front|rear)[ -](?:left|right)|(?:left|right)[ -](?:front|rear)|lf|fl|rf|fr|lr|rl|rr)";
const toeSample = labeledWorkshopReading(`${wheelLabel}(?: toe)?`, "degrees?|deg|°");
const sideReading = labeledWorkshopReading("(?:left|right)(?: toe)?", "degrees?|deg|°");
function readWheel(field: string, axle?: string) {
  // A possessive alone doesn't identify a wheel side across vehicle markets.
  const text = field.replace(/^(?:driver|passenger)['’]s (?=(?:left|right) )/, "")
    .replace(/ on (?:an?|the) alignment (?:printout|sheet|report)$/, "");
  const sample = toeSample(text);
  if (!sample) {
    const side = sideReading(text);
    if (side && axle) return { axle, side: side.label.split(" ")[0], value: side.value };
    return;
  }
  const location = sample.label.replace(/ toe$/, "");
  const short = location.length === 2;
  const front = short ? location.includes("f") : location.includes("front");
  const left = short ? location.includes("l") : location.includes("left");
  return { axle: front ? "front" : "rear", side: left ? "left" : "right", value: sample.value };
}

function totalToe(clauses: string[], question: string): Result | undefined {
  const target = /^(?:what(?: is|['’]s)|calculate) (?:the |my )?(?:total (front|rear) toe|(front|rear) total toe|total toe(?: (?:on|for) the (front|rear)(?: axle)?)?)\?$/.exec(question);
  const missing = /^(?:which|what) (?:additional |other )?(?:individual )?(?:toe )?reading (?:is needed|do (?:i|we) need) to calculate (?:the )?(front|rear) total toe\?$/.exec(question);
  const combined = /^(?:what(?: is|['’]s) (?:the )?(?:net|total|combined) toe (?:for|on) (?:that|this|the) axle|(?:which|what) way (?:is|are) (?:the pair|both wheels) pointing (?:overall|together)(?:,? and (?:by )?how much)?|what (?:is|does) (?:their|the) combined toe(?: measure)?)\?$/.test(question);
  if (!target && !missing && !combined) return;
  const declarations = clauses.filter(line => readToeConvention(line));
  if (declarations.length > 1) return;
  const convention = declarations.length ? readToeConvention(declarations[0]) : undefined;
  const axle = target?.[1] ?? target?.[2] ?? target?.[3] ?? missing?.[1];
  // An explicit heading owns its observations until the capture ends.
  // A requested axle in the question is not evidence of where measurements were taken.
  const fields: string[] = [];
  let heading: string | undefined;
  for (const line of clauses.filter(line => line !== declarations[0])) {
    const header = /^(?:the |my )?(front|rear)(?: axle)? toe(?: readings)?(?: on (?:my|the) (?:printout|sheet|report))?(?: are | were |:\s*|$)(.*)$/.exec(line);
    if (header) {
      if (heading || fields.length) return;
      heading = header[1];
    }
    const readings = header ? header[2] : line;
    if (readings) fields.push(...readings.split(/,\s*(?:and )?| and /));
  }
  const wheelAt = (field: string) => readWheel(field, heading);
  if (heading && axle && heading !== axle) return;
  if (convention?.axle && axle && convention.axle !== axle) return;
  if (fields.length === 1) {
    const wheel = wheelAt(fields[0]);
    if (!wheel || (axle && wheel.axle !== axle)) return;
    return { title: "One individual toe reading is missing", detail: "Axle total toe adds the two signed individual readings from the same alignment.",
      question: `What is the ${wheel.side === "left" ? "right" : "left"} ${wheel.axle} toe reading in degrees?` };
  }
  if (fields.length !== 2) return;
  const [a, b] = fields.map(wheelAt);
  if (convention?.axle && a && convention.axle !== a.axle) return;
  if (!a || !b) {
    if (!heading && fields.every(field => sideReading(field))) return { title: "Confirm the measured axle", detail: "Both toe values need to belong to the same axle.",
      question: "Which axle supplied those left and right toe readings?" };
    return;
  }
  if (heading && (a.axle !== heading || b.axle !== heading)) return;
  if (a.side === b.side || a.axle !== b.axle || (axle && axle !== a.axle)) {
    return { title: "Match the left and right toe readings", detail: "Total toe uses one left and one right reading from the requested axle.",
      question: `What did each side of the ${axle ?? "same"} axle read on this alignment report?` };
  }
  const total = Number((a.value + b.value).toPrecision(12));
  if (!Number.isFinite(total)) return;
  const detail = `The ${a.axle} ${a.side} reads ${a.value}° and the ${b.axle} ${b.side} reads ${b.value}°. Their signed sum is ${total}°.`;
  if (!total) return { title: "0 degrees total toe", detail };
  if (!convention) return { title: "Confirm the alignment report’s sign convention", detail, question: "Does this report use positive values for toe-in or for toe-out?" };
  const inward = agreesWithConvention(total, convention.sign) === (convention.direction === "in");
  const direction = inward ? "in" : "out";
  return { title: `${Math.abs(total)} ${Math.abs(total) === 1 ? "degree" : "degrees"} toe-${direction}`, detail };
}

const trimConvention = /^(?:(?:(?:the |this |my )?(?:supplied )?(?:scan convention|scanner|scan tool|scan report) (?:uses |(?:says|shows|defines) (?:that )?)))?(?:a )?(positive|negative)(?: (?:fuel trim|correction|trim|values?))? (?:for|means|as|is) (?:fuel (added|removed)(?: by the controller)?|(adding|removing) fuel)$/;
const trimSample = new RegExp(String.raw`^(?:it|(?:the |my )?(?:scanner|scan tool|fuel trim|correction|stft|ltft|short[- ]term fuel trim|long[- ]term fuel trim))\s*(?:(?:reports?|reads?|shows?|is|was)\s+|[:=]\s*)?(${decimal})\s*(?:percent|%)$`);
const asksTrim = /^(?:which action is the controller taking|(?:is (?:it|the controller)|am i) (?:adding or removing|removing or adding) fuel|what does (?:that|this|the trim) mean|what is the (?:fuel )?correction direction)\?$/;
function fuelCorrection(clauses: string[], question: string): Result | undefined {
  if (!asksTrim.test(question) || !/\b(?:fuel|stft|ltft)\b/.test(clauses.join(" "))) return;
  const convention = trimConvention.exec(clauses[0]);
  const observations = convention ? clauses.slice(1) : clauses;
  const sample = observations.length === 1 && trimSample.exec(observations[0]);
  if (!sample) return;
  const value = Number(sample[1]);
  if (!Number.isFinite(value)) return;
  if (!convention) return { title: "Confirm the fuel-trim convention", detail: `The reported correction is ${value}%.`, question: "Which sign does this scan display use for adding fuel?" };
  if (value === 0) return { title: "No fuel correction", detail: "The reported trim channel shows zero correction." };
  const declaredAdds = /^(added|adding)$/.test(convention[2] ?? convention[3]);
  const adds = agreesWithConvention(value, convention[1]) === declaredAdds;
  return { title: adds ? "Adding fuel" : "Removing fuel", detail: `On this display, ${convention[1]} values indicate fuel ${declaredAdds ? "addition" : "removal"}. The reported ${value}% therefore commands a ${Math.abs(value)}% ${adds ? "increase" : "decrease"} on this trim channel. This reading alone does not identify a faulty part.` };
}

export function signedInstrumentReading(report: string, question: string) {
  const clauses = report.replace(/\b(?:plus|minus)\s+(?=[.\d])/g, word => word.startsWith("plus") ? "+" : "-").split(/\.\s+|;\s*/);
  return totalToe(clauses, question) ?? fuelCorrection(clauses, question);
}

function conventionText(message: string) {
  return message.toLowerCase().trim().replace(/[.!]$/, "");
}

export function isInstrumentConvention(message: string) {
  const text = conventionText(message);
  return Boolean(readToeConvention(text)) || trimConvention.test(text);
}

export function completeInstrumentReading(report: string, question: string, message: string) {
  if (!signedInstrumentReading(report, question)?.question) return;
  return signedInstrumentReading(`${conventionText(message)}. ${report}`, question);
}

export function continueToeReading(report: string, question: string, updates: readonly string[]) {
  if (!/\b(?:toe|wheels|pair)\b/.test(question)) return;
  let result = signedInstrumentReading(report, question);
  for (const update of updates) {
    if (!result?.question) return;
    const value = conventionText(update);
    if (result.question.startsWith("Which axle supplied") && /^(?:(?:the|both were on the) )?(front|rear)(?: axle)?$/.test(value)) {
      const axle = /front|rear/.exec(value)![0];
      report = `${axle} axle toe. ${report}`;
    } else if (readToeConvention(value)) report = `${value}. ${report}`;
    else {
      const expected = /the (left|right) (front|rear) toe reading/.exec(result.question);
      if (!expected) return;
      const labeled = readWheel(value) ? value : `${expected[1]} ${expected[2]} toe is ${value}`;
      const wheel = readWheel(labeled);
      if (wheel?.side !== expected[1] || wheel.axle !== expected[2]) return;
      report += `. ${labeled}`;
    }
    result = signedInstrumentReading(report, question);
  }
  return result;
}
