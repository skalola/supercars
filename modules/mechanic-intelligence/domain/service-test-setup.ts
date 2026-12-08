import type { ConsumerGuidance } from "./consumer-guidance";
import { numeral } from "./measurement-quantity";
import { workshopReport } from "./workshop-report";

type Subject = "fluid level" | "ball-joint play" | "charging voltage";
type Axis = "engine state" | "engine speed" | "fluid temperature" | "suspension support";
type Condition = { label: string; low: number; high: number; unit: string } | { label: string; state: string };
type Setup = Map<Axis, Condition>;
type Field = { body: string; setup: Setup };
type Procedure = { subject: string; required: Field; observed: Field; otherTest?: string };
const number = (text: string) => Number(text.replaceAll(",", ""));
const quantity = new RegExp(String.raw`^(?:at )?(${numeral})\s*(?:°\s*([cf])\s*)?(?:\s*(?:-|to|through)\s*(${numeral})\s*)?(°\s*[cf]|rpm)$`);
const support = /^(?:with )?(?:(?:the )?suspension (?:hanging|at full droop)|(?:the )?lower (?:control )?arm supported(?: at (?:the )?(specified|indicated|prescribed) point)?)$/;
const state = /^(?:(?:with|while|at) )?(?:(?:the )?engine (?:was |is )?)?(idle|idling|off|stopped|running)$/;

function readCondition(text: string): [Axis, Condition] | undefined {
  const amount = quantity.exec(text);
  if (amount) {
    const unit = amount[4].replace(/\s/g, "").toUpperCase();
    if (amount[2] && "°" + amount[2].toUpperCase() !== unit) return;
    const low = number(amount[1]), high = number(amount[3] ?? amount[1]);
    if (![low, high].every(Number.isFinite) || low > high || (unit === "RPM" && low < 0)) return;
    const label = `${low}${amount[3] ? "–" + high : ""} ${unit}`;
    const canonical = (n: number) => unit === "°F" ? (n - 32) * 5 / 9 : n;
    return [unit === "RPM" ? "engine speed" : "fluid temperature", { label, unit: unit === "RPM" ? "rpm" : "°C", low: canonical(low), high: canonical(high) }];
  }
  const status = state.exec(text)?.[1];
  if (status) {
    const engine = status === "idle" || status === "idling" ? "idling" : status === "stopped" || status === "off" ? "off" : "running";
    return ["engine state", { label: "engine " + engine, state: engine }];
  }
  const load = support.exec(text);
  if (load) {
    const position = /hanging|droop/.test(text) ? "hanging" : load[1] ? "supported at the specified point" : "supported";
    return ["suspension support", { label: position === "hanging" ? "suspension hanging" : "lower arm " + position, state: position }];
  }
}

function coherent(setup: Setup) {
  const state = setup.get("engine state"), speed = setup.get("engine speed");
  if (!state || !speed || !("state" in state) || !("low" in speed)) return true;
  return state.state === "off" ? speed.high === 0 : speed.high > 0;
}

function readSetup(text: string): Setup | undefined {
  const setup: Setup = new Map();
  if (!text) return setup;
  for (const term of text.split(/,? and |,? (?=with |while |at (?:idle\b|[+\d.-]))/)) {
    const pair = readCondition(term);
    if (!pair || setup.has(pair[0])) return;
    setup.set(...pair);
  }
  return coherent(setup) ? setup : undefined;
}

function separateSetup(text: string) {
  // Units in the body can be the *result*. Only words introducing the
  // test conditions start the setup, including a bare prescribed RPM.
  const start = /(?:^| )(?=(?:with |while |at (?:the engine|idle\b|[+\d.-])))/.exec(text);
  const bare = !start && quantity.test(text);
  const body = bare ? "" : start ? text.slice(0, start.index) : text;
  const setup = readSetup(bare ? text : start ? text.slice(start.index).trim() : "");
  if (setup) return { body: body.trim(), setup };
}

const subjectTerms: Record<Subject, RegExp> = {
  "fluid level": /\b(?:gearbox|transmission|atf|fill sheet|fluid level)\b/,
  "ball-joint play": /\bball[- ]joint\b/,
  "charging voltage": /\b(?:charging (?:voltage|check|test)|alternator)\b/,
};
function subjectOf(text: string) {
  return (Object.keys(subjectTerms) as Subject[]).filter(subject => subjectTerms[subject].test(text));
}
const document = /^(?:for (?:this|the) (?:charging|fluid[- ]level|ball[- ]joint) (?:check|test),? )?(?:the |my |our )?(?:applicable |service |shop )?(?:sheet|fill sheet|manual|procedure|test card)(?: for (?:this|the) (?:gearbox|transmission|vehicle|joint))? (?:specifies|requires|calls for|gives|lists) (.+)$/;
const referenceBodies: Record<Subject, RegExp> = {
  "fluid level": /^(?:(?:checking|measuring) (?:the )?(?:(?:atf|fluid) )?level|(?:the )?(?:fluid[- ]level|atf[- ]level) check)$/,
  "ball-joint play": new RegExp(String.raw`^(?:a |an )?(?:maximum (?:of )?)?${numeral} mm (?:maximum(?: axial play)?|(?:of )?(?:axial )?play maximum)$`),
  "charging voltage": /^(?:(?:(?:checking|measuring) )?(?:the )?charging voltage)?$/,
};
const observedBodies: Record<Subject, RegExp> = {
  "fluid level": /^(?:(?:the )?(?:tech(?:nician)?|shop)|i|we) checked (?:it|(?:the )?(?:(?:atf|fluid) )?level)$|^(?:the )?(?:(?:atf|fluid) )?level (?:was )?checked$/,
  "ball-joint play": new RegExp(String.raw`^(?:the )?(?:(?:lower|upper) )?ball[- ]joint (?:measured|showed|had) ${numeral} mm (?:of )?axial play$`),
  "charging voltage": new RegExp(String.raw`^(?:(?:the )?(?:shop|tech(?:nician)?)|i|we) (?:measured|recorded) charging voltage$|^(?:charging|battery) voltage was (?:measured|recorded)$|^(?:the )?(?:meter|voltmeter) (?:read|showed) ${numeral} (?:v|volts?)$`),
};
function field(text: string, subject: Subject, reference: boolean): Field | undefined {
  const split = separateSetup(text);
  if (!split || !(reference ? referenceBodies : observedBodies)[subject].test(split.body)) return;
  if ((split.setup.has("fluid temperature") && subject !== "fluid level")
    || (split.setup.has("suspension support") && subject !== "ball-joint play")) return;
  return split;
}

function compare(expected: Condition, observed?: Condition): "matched" | "mismatch" | "unknown" {
  if (!observed) return "unknown";
  if ("state" in expected && "state" in observed) {
    if (expected.state === observed.state || (expected.state === "running" && observed.state === "idling")
      || (expected.state === "supported" && observed.state.startsWith("supported at"))) return "matched";
    if ((observed.state === "running" && expected.state === "idling") || (observed.state === "supported" && expected.state.startsWith("supported at"))) return "unknown";
    return "mismatch";
  }
  if ("low" in expected && "low" in observed && expected.unit === observed.unit) {
    if (observed.low >= expected.low && observed.high <= expected.high) return "matched";
    return observed.high < expected.low || observed.low > expected.high ? "mismatch" : "unknown";
  }
  return "unknown";
}

const decision = /\b(?:pass|fail|clear|condemn|judge|valid|meet|compare|establish|enough|within|acceptable|match|rule out)\b/;
const background = /^(?:an?|the) automatic (?:started engaging|engages) (?:drive|reverse) late after (?:a |the )?pan service$/;

function readComponentProcedure(report: string): Procedure | undefined {
  const subjects = subjectOf(report);
  if (subjects.length !== 1) return;
  const [subject] = subjects;
  let required: Field | undefined, observed: Field | undefined;
  for (const statement of workshopReport(report)) {
    if (subject === "fluid level" && background.test(statement.text)) continue;
    const source = document.exec(statement.text);
    if (source && (statement.role === "observation" || statement.role === "specification")) {
      if (required) return;
      required = field(source[1], subject, true);
      if (!required?.setup.size) return;
      continue;
    }
    // An assessment written after a completed level check provides no
    // evidence about the setup, but does not erase its measured conditions.
    const tested = subject === "fluid level" ? statement.text.replace(/ and called it (?:full|low|overfilled)$/, "") : statement.text;
    if (observed || (statement.role !== "observation" && !(tested !== statement.text && statement.role === "conclusion"))) return;
    observed = field(tested, subject, false);
    if (!observed) return;
  }
  if (!required || !observed) return;
  return { subject, required, observed };
}

// A named test can carry its own scope even when there is no component
// adapter. Join the procedure to a completed test only on the full name.
const testName = "([a-z][a-z-]*(?: [a-z][a-z-]*){0,5} (?:check|test))";
const namedRequirement = new RegExp(`^(?:the )?${testName} (?:requires|specifies|calls for) (.+)$`);
const namedTest = new RegExp(`^(?:we|i|the shop|the technician) (?:performed|completed|ran) (?:the )?${testName}(?: (.+))?$`);
function readNamedProcedure(report: string): Procedure | undefined {
  const statements = workshopReport(report);
  if (statements.length !== 2 || statements.some(s => s.role !== "observation" && s.role !== "specification")) return;
  const spec = statements.map(s => namedRequirement.exec(s.text)).find(Boolean);
  const actual = statements.map(s => s.role === "observation" && namedTest.exec(s.text)).find(match => !!match);
  if (!spec || !actual) return;
  const required = readSetup(spec[2]), observed = readSetup(actual[2] ?? "");
  // Generic test names do not identify which fluid a temperature belongs to.
  if (!required?.size || !observed || required.has("fluid temperature") || observed.has("fluid temperature")) return;
  return { subject: spec[1], required: { body: "", setup: required }, observed: { body: "", setup: observed },
    otherTest: actual[1] === spec[1] ? undefined : actual[1] };
}

export function serviceTestSetup(report: string, question: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  if (!decision.test(question) || !/\b(?:specifies|requires|calls for|gives|lists)\b/.test(report)) return;
  const procedure = readNamedProcedure(report) ?? readComponentProcedure(report);
  if (!procedure) return;
  const { subject, required, observed, otherTest } = procedure;
  const base = { urgency: "UNDETERMINED", topic: "MEASUREMENT", sources: [] } as const;
  let pending = updates;
  if (otherTest && updates.length) {
    // After a wrong-test record, require a completed record naming the
    // requested test. A bare condition could still belong to the other one.
    const replacement = namedTest.exec(updates[0]);
    const setup = replacement?.[1] === subject ? readSetup(replacement[2] ?? "") : undefined;
    if (!setup?.size) return;
    observed.setup = setup;
    pending = updates.slice(1);
  } else if (otherTest) return { ...base, title: "The two records describe different tests",
    detail: `The requirement describes the ${subject}. The reported conditions belong to the ${otherTest}.`,
    question: `What conditions were recorded for the ${subject} itself?` };
  for (const update of pending) {
    const data = readSetup(update.replace(/^(?:at|during|for) (?:that|the same) (?:test|check|measurement),? /, ""));
    if (!data?.size) return;
    for (const [axis, condition] of data) {
      const expected = required.setup.get(axis), previous = observed.setup.get(axis);
      if (!expected || (previous && (compare(expected, previous) !== "unknown" || compare(previous, condition) !== "matched"))) return;
      observed.setup.set(axis, condition);
    }
  }
  if (!coherent(observed.setup)) return;
  const mismatches: string[] = [], unknown: string[] = [];
  for (const [axis, expected] of required.setup) {
    let actual = observed.setup.get(axis);
    const speed = observed.setup.get("engine speed"), state = observed.setup.get("engine state");
    if (!actual && !/ (?:check|test)$/.test(subject) && axis === "engine state" && speed && "low" in speed && speed.low > 0) actual = { label: speed.label, state: "running" };
    if (!actual && !/ (?:check|test)$/.test(subject) && axis === "engine speed" && state && "state" in state && state.state === "off") actual = { label: state.label, low: 0, high: 0, unit: "rpm" };
    const status = compare(expected, actual);
    if (status === "mismatch" && actual) mismatches.push(actual.label);
    if (status === "unknown") unknown.push(axis);
  }
  const setup = [...required.setup.values()].map(condition => condition.label).join(" and ");
  const test = / (?:check|test)$/.test(subject) ? subject : `${subject} check`;
  if (mismatches.length) return { ...base, title: "Repeat the measurement under the specified conditions",
    detail: `The report gives ${mismatches.join(" and ")}. The procedure requires ${setup}. Have the shop repeat the ${test} under those conditions before using the result.` };
  if (unknown.length) {
    const observation = [...observed.setup.values()].map(value => value.label);
    const reading = new RegExp(String.raw`(${numeral}) (v|volts?|mm)\b`).exec(observed.body);
    if (reading) observation.unshift(reading[1] + " " + (reading[2] === "mm" ? "mm" : "V"));
    const given = observation.length ? `The note records ${observation.join(" and ")}. ` : "";
    return { ...base, title: "Confirm the conditions of the measurement", detail: given + `The procedure requires ${setup}.`,
      question: `What ${unknown.join(" and ")} did the shop record during that check?` };
  }
  if (subject === "ball-joint play") {
    const length = new RegExp(String.raw`(${numeral}) mm`);
    const maximum = Number(length.exec(required.body)?.[1]), measured = Number(length.exec(observed.body)?.[1]);
    if (![maximum, measured].every(v => Number.isFinite(v) && v >= 0)) return;
    return { ...base, title: measured > maximum ? "Axial play exceeds the supplied maximum" : "Axial play meets the supplied maximum",
      detail: `The measurement was made with ${setup}. The reported ${measured} mm is ${measured > maximum ? "above" : "within"} the stated maximum of ${maximum} mm.` };
  }
  return { ...base, title: "The stated test conditions matched",
    detail: `The reported ${test} meets the supplied setup of ${setup}. Compare its result with the applicable service limit before deciding on repair.` };
}
