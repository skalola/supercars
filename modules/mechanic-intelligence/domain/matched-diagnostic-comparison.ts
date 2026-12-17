import { compareInterventionConditions } from "./intervention-result";
import { operatingConditions } from "./physics/operating-conditions";
import { locatedWorkshopReport } from "./workshop-report";

const objective = /\b(?:compar\w*|conclud\w*|infer|establish|confirm|prove|verify|isolat\w*|distinguish|mean|show|evidence|next (?:check|test))\b/i;
const safety = /\b(?:safe|drive home|drive it|tow|smoke|fire|injur\w*|high[- ]voltage|how do i|bypass|jumper)\b/i;
const ambiguity = /\b(?:if|perhaps|might|may have|seemed|assum\w*|expected|unknown|uncertain|purported|probably|only reported|not recorded|not measured|did not check)\b/i;
const phasePrefix = /^(before (?:the )?(?:change|intervention|adjustment)|(?:at )?baseline|(?:during|with) (?:the )?(?:change|intervention|adjustment)|after (?:the )?(?:change|intervention|adjustment)|(?:after|with) (?:the )?original (?:setting|configuration|state) (?:was )?restored|after (?:the )?(?:restoration|reversal))[,]?\s+/i;
const outcome = /^(?:the )?([a-z][a-z0-9#-]*(?:\s+[a-z][a-z0-9#-]*){0,7}?)\s+(?:(?:was|is|remained|stayed)\s+(present|absent|audible|visible)|(?:(?:did not|didn't) (recur|return|occur|appear))|(returned|recurred|disappeared|cleared|persisted|stopped|occurred|appeared))\b(.*)$/i;
const normalized = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

type Observation = {kind: "presence"; present: boolean} | {kind: "invariant"} |
  {kind: "quantity"; value: number; unit: string; basis: string; display: string};
type Sample = {
  subject: string; observation: Observation; conditions: Record<string, string>; sameConditions: boolean;
  unresolvedContext: boolean; phase?: "BASE" | "CHANGED" | "RESTORED";
};

const number = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)`;
const measurementUnits = {
  ms: ["elapsed time", "s", .001], millisecond: ["elapsed time", "s", .001], milliseconds: ["elapsed time", "s", .001],
  s: ["elapsed time", "s", 1], second: ["elapsed time", "s", 1], seconds: ["elapsed time", "s", 1],
  hz: ["frequency", "Hz", 1], khz: ["frequency", "Hz", 1000],
  db: ["sound level", "dB", 1], dba: ["A-weighted sound level", "dBA", 1],
  g: ["acceleration magnitude", "g", 1], "m/s²": ["acceleration magnitude", "g", 1 / 9.80665],
  mm: ["displacement", "mm", 1], cm: ["displacement", "mm", 10], "µm": ["displacement", "mm", .001],
  psi: ["pressure", "kPa", 6.894757293168361], kpa: ["pressure", "kPa", 1], bar: ["pressure", "kPa", 100],
  v: ["voltage", "V", 1], mv: ["voltage", "V", .001], a: ["current", "A", 1], ma: ["current", "A", .001],
} as const;
const numeric = new RegExp(String.raw`^(?:the )?([a-z][a-z0-9# -]{0,72}?)\s+(?:(?:was|is|stayed|remained|measured|read|registered|held)(?:\s+at)?|(?:started|began|appeared|occurred)\s+after|lasted)\s+(${number})\s*(milliseconds?|seconds?|ms|kHz|Hz|dBA|dB|m/s²|mm|cm|µm|psi|kPa|bar|mV|V|mA|A|s|g)(?![\w/²])\s*(.*)$`, "i");
const invariant = /^(?:the )?([a-z][a-z0-9# -]{0,72}?)\s+(?:(?:was|remained|stayed)\s+(?:unchanged|the same|at the same (?:level|amplitude|frequency))|(?:did not|didn't) change)\b(.*)$/i;
const perceived = /^(?:i|we|the technician) (?:heard|observed|recorded|noticed) (?:the |a |an )?([a-z][a-z0-9#-]*(?: [a-z][a-z0-9#-]*){0,7}?)(\s+(?:at|in|with|under|while|during)\b.*)?$/i;
const gearNumbers: Record<string, string> = {first:"1", second:"2", third:"3", fourth:"4", fifth:"5", sixth:"6", seventh:"7", eighth:"8"};
function normalizedConditions(text: string) {
  return text
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:r\/?min|revs? per minute)\b/gi, "$1 rpm")
    .replace(/\b(?:engine speed|rpm)(?:\s+(?:was|is|held|set|stayed|remained|fixed))*\s*(?:at|of)?\s*(?=\d)/gi, "at ")
    .replace(/\b(?:road|vehicle) speed(?:\s+(?:was|is|held|set|stayed|remained|fixed))*\s*(?:at|of)?\s*(?=\d)/gi, "at ")
    .replace(/\b(\d+(?:\.\d+)?)\s*kmh\b/gi, "$1 km/h")
    .replace(/\b(?:in\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth) gear\b/gi,
      (_, gear: string) => "in gear " + gearNumbers[gear.toLowerCase()])
    .replace(/\b(?:light|low|reduced) load\b/gi, "loadlevel_light")
    .replace(/\b(?:heavy|high|increased) load\b/gi, "loadlevel_heavy")
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:%|percent)\s+(?:engine )?load\b/gi, (_, amount: string) => "loadlevel_" + Number(amount) + "percent")
    .replace(/\b(?:off throttle|closed throttle)\b/gi, "throttle_closed")
    .replace(/\b(?:on throttle|open throttle)\b/gi, "throttle_open");
}

function conditionContext(text: string) {
  text = normalizedConditions(text);
  const shared = /\b(?:same|matched|identical) (?:operating |test )?conditions\b/i.test(text);
  const moving = /\b(?:moving|rolling|driving)\b/gi, stationary = /\b(?:parked|stationary|at rest|at a standstill)\b/gi;
  const hasMotion = Boolean(text.match(moving)), hasStationary = Boolean(text.match(stationary));
  const conditions = operatingConditions(text);
  const loads = [...new Set([...text.matchAll(/\bloadlevel_([a-z0-9.]+)\b/gi)].map(match=>match[1]))];
  const throttles = [...new Set([...text.matchAll(/\bthrottle_(open|closed)\b/gi)].map(match=>match[1]))];
  if (conditions && hasMotion !== hasStationary) conditions.vehicleMotion = hasMotion ? "moving" : "stationary";
  if (conditions && loads.length === 1) conditions.load = loads[0].replace("percent", "%") + " load";
  if (conditions && throttles.length === 1) conditions.throttle = throttles[0] + " throttle";
  // An unknown residual can identify a different test setup.
  const remaining = text
    .replace(/\b(?:same|matched|identical) (?:operating |test )?conditions\b/gi, "")
    .replace(/\b(?:at )?\d+(?:\.\d+)?\s*(?:rpm|mph|km\/h|kph)\b/gi, "")
    .replace(/\b(?:in gear \d+|in \d+(?:st|nd|rd|th)? gear)\b/gi, "")
    .replace(/\b(?:under (?:electrical |mechanical )?load|while loaded|full load|loaded (?:operation|test|pull)|uphill|unloaded|no[- ]load|open[- ]circuit|off[- ]load)\b/gi, "")
    .replace(/\b(?:cold|warm|hot|idling|idle|cranking|acceleration|accelerating|cruise|cruising|loadlevel_[a-z0-9.]+|throttle_(?:open|closed))\b/gi, "")
    .replace(moving, "").replace(stationary, "")
    .replace(/\b(?:then|and|with|at|under|while|during|in|on|the|engine|vehicle|roughly|about)\b|[\s,.:]+/gi, "");
  return {conditions: conditions ?? {}, sameConditions: shared,
    unresolvedContext: !conditions || hasMotion && hasStationary || loads.length > 1 || throttles.length > 1 || Boolean(remaining)};
}

function readSample(text: string, previous?: Sample): Sample | undefined {
  const label = phasePrefix.exec(text);
  const body = label ? text.slice(label[0].length) : text;
  const front = /^(?:at|during|under|while|in|with) [^,]+,\s*/i.exec(body) ??
    /^(?:at|during|under|while|in|with) .+?\s+(?=(?:the|it|we|i)\s+)/i.exec(body);
  const observed = front ? body.slice(front[0].length) : body;
  if (ambiguity.test(body)) return;
  const quantity = numeric.exec(observed);
  const same = invariant.exec(observed);
  const qualitative = outcome.exec(observed);
  const hearing = perceived.exec(observed);
  const match = quantity ?? same ?? qualitative ?? hearing;
  if (!match) return;
  let subject = normalized(match[1]);
  const inherited = /^(?:it|this|that|the same|symptom|reading|level|measurement|amplitude|frequency|delay|duration)$/i.test(subject);
  if (inherited && !previous) return;
  if (inherited && previous) {
    const generic = /^(?:it|this|that|the same|symptom|reading|measurement)$/i.test(subject);
    if (!generic && !new RegExp("\\b" + subject + "\\b").test(previous.subject)) return;
    subject = previous.subject;
  }
  const prefix = label?.[1].toLowerCase();
  const phase = !prefix ? undefined : /restored|restoration|reversal/.test(prefix) ? "RESTORED" :
    /^(?:before|(?:at )?baseline)/.test(prefix) ? "BASE" : "CHANGED";
  let result: Observation;
  let trailing = "";
  if (quantity) {
    const [basis, unit, factor] = measurementUnits[normalized(quantity[3]) as keyof typeof measurementUnits];
    const value = Number(quantity[2]) * factor;
    if (!Number.isFinite(value)) return;
    const timing = /\b(?:started|began|appeared|occurred) after\b/i.test(quantity[0]) ? "onset" :
      /\blasted\b/i.test(quantity[0]) ? "duration" : undefined;
    if (timing && !subject.endsWith(" " + timing)) subject += " " + timing;
    result = {kind: "quantity", basis, unit, value, display: quantity[2] + " " + quantity[3]};
    trailing = quantity[4];
  } else if (same) {
    if (!previous || subject !== previous.subject) return;
    result = previous.observation;
    trailing = same[2];
  } else if (qualitative) {
    const [, , adjective, negative, verb, context] = qualitative;
    result = {kind: "presence", present: !negative && !/^(?:absent|disappeared|cleared|stopped)$/i.test(adjective ?? verb ?? "")};
    trailing = context;
  } else {
    result = {kind: "presence", present: true};
    trailing = hearing?.[2] ?? "";
  }
  const context = conditionContext([front?.[0], trailing].filter(Boolean).join(" ").trim());
  return {subject, observation: result, phase, ...context};
}

function sameObservable(a: Sample, b: Sample) {
  return a.subject === b.subject && a.observation.kind === b.observation.kind &&
    (a.observation.kind !== "quantity" || b.observation.kind === "quantity" && a.observation.basis === b.observation.basis);
}
function sameReading(a: Sample, b: Sample) {
  if (a.observation.kind === "invariant" && b.observation.kind === "invariant") return true;
  if (a.observation.kind === "presence" && b.observation.kind === "presence") return a.observation.present === b.observation.present;
  return a.observation.kind === "quantity" && b.observation.kind === "quantity" &&
    Math.abs(a.observation.value - b.observation.value) <=
      8 * Number.EPSILON * Math.max(Math.abs(a.observation.value), Math.abs(b.observation.value));
}

const namedChange = /^(?:(?:i|we|the (?:shop|technician|tester)) )?(?:changed|adjusted|switched|varied|toggled) (?:(?:only (?:the )?)([a-z][a-z0-9#-]*(?: [a-z][a-z0-9#-]*){0,5})|(?:the )?([a-z][a-z0-9#-]*(?: [a-z][a-z0-9#-]*){0,5}?) (?:alone|by itself))$/i;
const onlyChange = /^(?:the )?only (?:change|variable changed) was (?:the )?([a-z][a-z0-9#-]*(?: [a-z][a-z0-9#-]*){0,5})$/i;
const restoredChange = /^(?:(?:i|we|the (?:shop|technician|tester)) )?restored (?:the )?original (?:setting|state|configuration) (?:of|for) (?:the )?([a-z][a-z0-9#-]*(?: [a-z][a-z0-9#-]*){0,5})$/i;
const unchangedSetup = /^(?:(?:all )?other (?:settings|conditions|variables) (?:were held|stayed|remained) (?:fixed|constant|unchanged)|(?:all )?tests used the same (?:operating |test )?conditions)$/i;

function scopeComparison(samples: readonly Sample[], commonSetup: boolean) {
  const baseline = samples[0];
  if (samples.some(sample => sample.unresolvedContext)) return "missing";
  for (const sample of samples.slice(1)) {
    const forward = compareInterventionConditions({baseline: baseline.conditions, retest: sample.conditions});
    const reverse = compareInterventionConditions({baseline: sample.conditions, retest: baseline.conditions});
    if (forward === "incomparable" || reverse === "incomparable") return "incomparable";
    if ((forward !== "comparable" || reverse !== "comparable") && !commonSetup && !sample.sameConditions) return "missing";
  }
  return "comparable";
}

const axisNames: Record<string, string> = {engineSpeed:"engine RPM",roadSpeed:"road speed",vehicleMotion:"vehicle motion",
  load:"load",operation:"operating mode",temperature:"temperature",gear:"gear",throttle:"throttle state"};
const axisLabels: Record<string, string> = {"engine speed":"engineSpeed", "engine rpm":"engineSpeed", rpm:"engineSpeed",
  "road speed":"roadSpeed", "vehicle speed":"roadSpeed", gear:"gear", load:"load", "engine load":"load", throttle:"throttle"};
const heldCondition = /^(?:(?:i|we|the technician) (?:held|kept) (?:the )?)?(engine speed|engine rpm|rpm|road speed|vehicle speed|gear|engine load|load|throttle) (?:(?:was )?held |stayed |remained |was )?(?:constant|fixed|unchanged|steady)(?: at (.+))?$/i;
const fixedCondition = /^(engine speed|engine rpm|rpm|road speed|vehicle speed|gear|engine load|load|throttle) (?:was held|stayed|remained|was kept) at (.+)$/i;

function heldAxis(text: string) {
  const match = heldCondition.exec(text) ?? fixedCondition.exec(text);
  if (!match) return;
  const axis = axisLabels[normalized(match[1])];
  if (!match[2]) return {axis, value:"constant as reported"};
  const context = conditionContext(axis === "gear" ? "in gear " + match[2] : "at " + match[2]);
  const value = !context.unresolvedContext && context.conditions[axis];
  if (value) return {axis, value};
}

const axisChange = /^(?:(?:i|we|the technician) (?:raised|lowered|changed|varied|increased|decreased) (?:the )?)?(engine speed|engine rpm|rpm|road speed|vehicle speed|gear|engine load|load) (?:(?:was )?(?:raised|lowered|changed|varied|increased|decreased)|went|rose|fell)?\s*from (.+?) to (.+)$/i;
function condensedComparison(statements: readonly {text: string}[]): Sample[] | undefined {
  const held = new Map<string, string>();
  let transition: {axis: string; before: string; after: string} | undefined;
  let subject: string | undefined;
  const axisPoint = (axis: string, value: string) => {
    const context = conditionContext(axis === "gear" ? "in gear " + value : "at " + value);
    return !context.unresolvedContext ? context.conditions[axis] : undefined;
  };
  for (const statement of statements) {
    if (ambiguity.test(statement.text)) return;
    const clauses = statement.text.toLowerCase().split(/\s+while\s+(?=(?:the )?(?:road speed|vehicle speed|engine speed|engine rpm|rpm|gear|engine load|load|throttle)\b)/i);
    for (const part of clauses) {
      const clause = part.replace(/^the (?=road speed|vehicle speed|engine speed|engine rpm|gear|engine load|load|throttle)/, "");
      const fixed = heldAxis(clause);
      const change = axisChange.exec(clause);
      const same = invariant.exec(clause);
      if (fixed) {
        if (held.has(fixed.axis) && held.get(fixed.axis) !== fixed.value) return;
        held.set(fixed.axis, fixed.value);
      } else if (change && !transition) {
        const axis = axisLabels[normalized(change[1])];
        // A trailing unit can apply to both endpoints of a single stated range.
        const unit = /(?:rpm|mph|km\/h|percent load|% load)$/i.exec(change[3])?.[0];
        const first = /^\d+(?:\.\d+)?$/.test(change[2]) && unit ? change[2] + " " + unit : change[2];
        const before = axisPoint(axis, first), after = axisPoint(axis, change[3]);
        if (!before || !after || before === after) return;
        transition = {axis,before,after};
      } else if (same && !subject && !same[2].trim() && !/^(?:it|this|that|they|reading)$/i.test(same[1])) {
        subject = normalized(same[1]);
      } else return;
    }
  }
  if (!transition || !subject || !held.size || held.has(transition.axis)) return;
  return [transition.before, transition.after].map(value => ({
    subject, observation:{kind:"invariant"}, conditions:{...Object.fromEntries(held), [transition.axis]:value},
    sameConditions:false, unresolvedContext:false,
  }));
}

function recommendedCheck(subject: string, requirement: string) {
  return ["Have a technician obtain matched observations of " + subject + " " + requirement + "."];
}

// An invariant oscillation rate tests proportional tracking independently
// of the response amplitude. It cannot identify an individual component.
function rateDependence(facts: string, question: string) {
  if (!/\b(?:frequency|rate|hertz|hz)\b/i.test(facts) ||
      !/\b(?:comparison|suggest|favor|support|depend|source|prove|cause|track|infer|indicate|conclude)\w*\b/i.test(question) ||
      ambiguity.test(facts) || /\b(?:not measured|different runs|unclear|possibly|instead of|amplitude changed)\b/i.test(facts)) return;
  const speedAxes = [
    { name: "engine speed", term: "(?:engine (?:speed|rpm)|rpm)", className: "engine-order" },
    { name: "road speed", term: "(?:(?:road|vehicle) speed)", className: "wheel or road-speed related" },
  ];
  const stable = "(?:unchanged|constant|steady|fixed|the same)";
  for (const [index, varied] of speedAxes.entries()) {
    const held = speedAxes[1-index];
    const changed = new RegExp("\\b" + varied.term + " (?:was |is )?(?:changed|varied|rose|fell|increased|decreased|doubled)\\b|\\b(?:changed|varied|raised|lowered|increased|decreased) (?:the )?" + varied.term + "\\b", "i");
    if (!changed.test(facts)) continue;
    const clauses = facts.split(/[,.;]|\b(?:while|whereas|but)\b/i);
    const fixed = clauses.filter(line => new RegExp("\\b" + stable + "\\b|\\bdid not change\\b", "i").test(line));
    if (!fixed.some(line => new RegExp(held.term, "i").test(line)) ||
        !fixed.some(line => /\b(?:frequency|rate|hertz|hz)\b/i.test(line)) ||
        fixed.some(line => new RegExp(varied.term, "i").test(line))) continue;
    return {
      title: "The observed frequency did not track " + varied.name,
      detail: "The frequency stayed constant as " + varied.name + " changed with " + held.name +
        " held fixed. This weakens a simple " + varied.className + " explanation and favors a " + held.className +
        " source relative to it. Holding " + held.name + " fixed cannot prove dependence on it or identify a failed part.",
      nextChecks: ["Compare synchronized frequency and speed records with " + held.name +
        " varied independently at constant " + varied.name + ". Check whether the frequency scales with that speed."],
    };
  }
}

export function matchedDiagnosticComparison(turns: readonly string[]): {title:string; detail:string; nextChecks:string[]} | undefined {
  const latest = turns.at(-1);
  if (!latest || turns.length > 8 || turns.join(" ").length > 2800 || safety.test(latest)) return;
  const questions = locatedWorkshopReport(latest).filter(clause => clause.role === "question");
  if (questions.length === 1) {
    const facts = turns.flatMap(turn => locatedWorkshopReport(turn).filter(row => row.role === "observation").map(row => row.text));
    const dependence = rateDependence(facts.join(". "), questions[0].text);
    if (dependence) return dependence;
  }
  if (questions.length !== 1 || !objective.test(questions[0].text) ||
      /\b(?:calculate|convert|how much|how many|how to|replace|part number)\b/i.test(questions[0].text)) return;
  const statements = turns.flatMap(turn => locatedWorkshopReport(turn).filter(clause => clause.role === "observation"));
  const readings: {index: number; sample: Sample}[] = [];
  for (const [index, statement] of statements.entries()) {
    const sample = readSample(statement.text, readings.at(-1)?.sample);
    if (sample) readings.push({index, sample});
  }
  const condensed = readings.length < 2 ? condensedComparison(statements) : undefined;
  if ((!condensed && readings.length < 2) || readings.length > 3) return;
  const samples = condensed ?? readings.map(row => row.sample);
  const [baseline, changed, restored] = samples;
  if (samples.some(sample => !sameObservable(baseline, sample))) return;
  const unchanged = sameReading(baseline, changed);
  const subject = baseline.subject;

  if (samples.some(sample => sample.phase)) {
    if (baseline.phase !== "BASE" || changed.phase !== "CHANGED" || (restored && restored.phase !== "RESTORED")) return;
    const common = statements.some(statement => unchangedSetup.test(statement.text));
    const scope = scopeComparison(samples, common);
    if (scope !== "comparable") return {
      title: "The intervention observations are not a matched comparison",
      detail: scope === "incomparable" ? "The recorded operating conditions changed along with the intervention." :
        "The record does not establish equivalent operating conditions for every observation.",
      nextChecks: recommendedCheck(subject, "at the original operating point across the relevant states"),
    };

    const changes = statements.flatMap((statement, index) => {
      const match = namedChange.exec(statement.text) ?? onlyChange.exec(statement.text);
      return match ? [{index, factor: normalized(match[1] ?? match[2])}] : [];
    });
    const restorations = statements.flatMap((statement, index) => {
      const match = restoredChange.exec(statement.text);
      return match ? [{index, factor: normalized(match[1])}] : [];
    });
    // Unclassified changes or qualifications can invalidate isolation. Defer
    // the causal claim when the observation grammar cannot account for them.
    const recognized = new Set([...readings, ...changes, ...restorations].map(row => row.index));
    const extra = statements.some((statement, index) => !recognized.has(index) && !unchangedSetup.test(statement.text));
    const change = changes[0], restoration = restorations[0];
    const isolated = !extra && changes.length === 1 && change.index > readings[0].index && change.index < readings[1].index;
    const reversed = isolated && restored && restorations.length === 1 && restoration.factor === change.factor &&
      restoration.index > readings[1].index && restoration.index < readings[2].index;
    if (reversed && !unchanged && sameReading(baseline, restored)) return {
      title: "The symptom followed the recorded reversal",
      detail: "Under matched conditions, " + subject + " changed when only the " + change.factor +
        " changed and returned to its baseline state when the original setting was restored. This supports an effect of that change in the recorded test.",
      nextChecks: recommendedCheck(subject, "in an independent repeat and verify the mechanism before attributing a failed part"),
    };
    if (unchanged && (!restored || sameReading(baseline, restored))) return {
      title: "The recorded intervention produced no observed symptom change",
      detail: "The same symptom state was observed across the recorded comparable trials. A contribution outside those test conditions remains unresolved.",
      nextChecks: recommendedCheck(subject, "under the original symptom conditions while independently checking the selected input or output"),
    };
    return {
      title: "The observed change remains causally unresolved",
      detail: reversed ? "The response after restoration did not reproduce the baseline symptom state." :
        "The record leaves either the isolated change or its matched reversal unverified.",
      nextChecks: recommendedCheck(subject, "before and after one documented change, using any applicable approved reversible test record"),
    };
  }

  const held = new Map<string, string>();
  if (!condensed) {
    const readingIndices = new Set(readings.map(row => row.index));
    for (const [index, statement] of statements.entries()) {
      if (readingIndices.has(index)) continue;
      const fixed = heldAxis(statement.text);
      if (!fixed || held.has(fixed.axis) && held.get(fixed.axis) !== fixed.value) return;
      held.set(fixed.axis, fixed.value);
    }
    for (const sample of samples) {
      for (const [axis,value] of held) {
        if (sample.conditions[axis] && value !== "constant as reported" && value !== sample.conditions[axis]) return;
        sample.conditions[axis] ??= value;
      }
    }
  }
  if (samples.length !== 2 || samples.some(sample => sample.unresolvedContext)) return;
  const axes = new Set([...Object.keys(baseline.conditions), ...Object.keys(changed.conditions)]);
  const different = [...axes].filter(axis => baseline.conditions[axis] !== changed.conditions[axis]);
  if (!different.length) return;
  const isolated = different.length === 1 && [...axes].length > 1 &&
    Boolean(baseline.conditions[different[0]] && changed.conditions[different[0]]);
  if (isolated) {
    const axis = different[0];
    if (held.has(axis)) return;
    const heldDescription = [...axes].filter(item => item !== axis).map(item => (axisNames[item] ?? item) + " (" + baseline.conditions[item] + ")").join(", ");
    const evidence = baseline.observation.kind === "quantity" && changed.observation.kind === "quantity"
      ? " Recorded " + baseline.observation.basis + ": " + baseline.observation.display + " and " + changed.observation.display + "." : "";
    return {
      title: unchanged ? "The measured response stayed the same under one recorded operating change" :
        "The symptom tracked one recorded operating-condition change",
      detail: (axisNames[axis] ?? axis) + " changed from " + baseline.conditions[axis] + " to " + changed.conditions[axis] +
        ". Held in the record: " + heldDescription + ". " + subject + (unchanged ? " showed no observed change in this comparison." :
          " changed in this comparison. This localizes the conditions of the reported response.") + evidence,
      nextChecks: recommendedCheck(subject, unchanged ?
        "while varying a different candidate condition alone and recording the same observable" :
        "while varying that condition alone and measuring the relevant physical response"),
    };
  }
  return {
    title: "The operating observations do not isolate a single condition",
    detail: (unchanged ? "The reported observation stayed the same. " : "The reported symptom differs. ") +
      "The record leaves more than one operating variable changed or unconfirmed.",
    nextChecks: recommendedCheck(subject, "with the relevant setup held fixed and one condition varied at a time"),
  };
}
