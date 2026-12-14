import { compareInterventionConditions } from "./intervention-result";
import { operatingConditions } from "./physics/operating-conditions";
import { locatedWorkshopReport } from "./workshop-report";

const objective = /\b(?:compar\w*|conclud\w*|infer|establish|confirm|prove|verify|isolat\w*|distinguish|mean|show|evidence|next (?:check|test))\b/i;
const safety = /\b(?:safe|drive home|drive it|tow|smoke|fire|injur\w*|high[- ]voltage|how do i|bypass|jumper)\b/i;
const ambiguity = /\b(?:if|perhaps|might|may have|seemed|assum\w*|expected|unknown|uncertain|purported|probably|only reported|not recorded|not measured|did not check)\b/i;
const phasePrefix = /^(before (?:the )?(?:change|intervention|adjustment)|(?:at )?baseline|(?:during|with) (?:the )?(?:change|intervention|adjustment)|after (?:the )?(?:change|intervention|adjustment)|(?:after|with) (?:the )?original (?:setting|configuration|state) (?:was )?restored|after (?:the )?(?:restoration|reversal))[,]?\s+/i;
const outcome = /^(?:the )?([a-z][a-z0-9#-]*(?:\s+[a-z][a-z0-9#-]*){0,7}?)\s+(?:(?:was|is|remained|stayed)\s+(present|absent|audible|visible)|(?:(?:did not|didn't) (recur|return|occur|appear))|(returned|recurred|disappeared|cleared|persisted|stopped|occurred|appeared))\b(.*)$/i;
const normalized = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

type Sample = {
  subject: string; present: boolean; conditions: Record<string, string>; sameConditions: boolean;
  unresolvedContext: boolean; phase?: "BASE" | "CHANGED" | "RESTORED";
};

function conditionContext(text: string) {
  if (!text) return {conditions: {}, sameConditions: false, unresolvedContext: false};
  const shared = /\b(?:same|matched|identical) (?:operating |test )?conditions\b/i.test(text);
  const moving = /\b(?:moving|rolling|driving)\b/i, stationary = /\b(?:parked|stationary|at rest|at a standstill)\b/i;
  const hasMotion = moving.test(text), hasStationary = stationary.test(text);
  const conditions = operatingConditions(text);
  if (conditions && hasMotion !== hasStationary) conditions.vehicleMotion = hasMotion ? "moving" : "stationary";
  // Remove recognized condition phrases. Residual words may name a different
  // load, environment or setup that the known condition axes cannot compare.
  const remaining = text
    .replace(/\b(?:same|matched|identical) (?:operating |test )?conditions\b/gi, "")
    .replace(/\b(?:at )?\d+(?:\.\d+)?\s*(?:rpm|mph|km\/h|kph)\b/gi, "")
    .replace(/\b(?:in gear \d+|in \d+(?:st|nd|rd|th)? gear)\b/gi, "")
    .replace(/\b(?:under (?:electrical |mechanical )?load|while loaded|full load|loaded (?:operation|test|pull)|uphill|unloaded|no[- ]load|open[- ]circuit|off[- ]load)\b/gi, "")
    .replace(/\b(?:cold|cool|warm|hot|heated|idling|idles?|cranking|acceleration|accelerating|cruise|cruising)\b/gi, "")
    .replace(moving, "").replace(stationary, "")
    .replace(/\b(?:then|and|with|at|under|while|during|in|on|the|engine|vehicle)\b|[\s,.:]+/gi, "");
  return {conditions: conditions ?? {}, sameConditions: shared, unresolvedContext: !conditions || hasMotion && hasStationary || Boolean(remaining)};
}

function readSample(text: string): Sample | undefined {
  const label = phasePrefix.exec(text);
  const body = label ? text.slice(label[0].length) : text;
  // A marked condition may precede the observation. Keep its qualifiers in
  // the same evidence row rather than borrowing context from another sentence.
  const front = /^(at|during|under|while) ([^,]+),\s*/i.exec(body);
  const match = outcome.exec(front ? body.slice(front[0].length) : body);
  if (!match || ambiguity.test(body)) return;
  const [, subject, adjective, negative, verb, trailing] = match;
  if (/^(?:it|this|that|they|the same|symptom)$/i.test(subject)) return;
  const present = !negative && !/^(?:absent|disappeared|cleared|stopped)$/i.test(adjective ?? verb ?? "");
  const prefix = label?.[1].toLowerCase();
  const phase = !prefix ? undefined : /restored|restoration|reversal/.test(prefix) ? "RESTORED" :
    /^(?:before|(?:at )?baseline)/.test(prefix) ? "BASE" : "CHANGED";
  const context = conditionContext([front?.[0], trailing].filter(Boolean).join(" ").trim());
  return {subject: normalized(subject), present, phase, ...context};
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

function recommendedCheck(subject: string, requirement: string) {
  return ["Have a technician obtain matched observations of " + subject + " " + requirement + "."];
}

export function matchedDiagnosticComparison(turns: readonly string[]): {title:string; detail:string; nextChecks:string[]} | undefined {
  const latest = turns.at(-1);
  if (!latest || turns.length > 8 || turns.join(" ").length > 2800 || safety.test(latest)) return;
  const questions = locatedWorkshopReport(latest).filter(clause => clause.role === "question");
  if (questions.length !== 1 || !objective.test(questions[0].text) ||
      /\b(?:calculate|convert|how much|how many|how to|replace|part number)\b/i.test(questions[0].text)) return;
  const statements = turns.flatMap(turn => locatedWorkshopReport(turn).filter(clause => clause.role === "observation"));
  const readings = statements.flatMap((statement, index) => {
    const sample = readSample(statement.text);
    return sample ? [{index, sample}] : [];
  });
  if (readings.length < 2 || readings.length > 3) return;
  const samples = readings.map(row => row.sample);
  const [baseline, changed, restored] = samples;
  if (samples.some(sample => sample.subject !== baseline.subject)) return;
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
    if (reversed && baseline.present !== changed.present && restored.present === baseline.present) return {
      title: "The symptom followed the recorded reversal",
      detail: "Under matched conditions, " + subject + " changed when only the " + change.factor +
        " changed and returned to its baseline state when the original setting was restored. This supports an effect of that change in the recorded test.",
      nextChecks: recommendedCheck(subject, "in an independent repeat and verify the mechanism before attributing a failed part"),
    };
    if (baseline.present === changed.present && (!restored || restored.present === baseline.present)) return {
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

  if (samples.length !== 2 || statements.length !== readings.length || samples.some(sample => sample.unresolvedContext)) return;
  const axes = new Set([...Object.keys(baseline.conditions), ...Object.keys(changed.conditions)]);
  const different = [...axes].filter(axis => baseline.conditions[axis] !== changed.conditions[axis]);
  if (!different.length || baseline.present === changed.present) return;
  const isolated = different.length === 1 && [...axes].length > 1 &&
    Boolean(baseline.conditions[different[0]] && changed.conditions[different[0]]);
  if (isolated) {
    const axis = different[0];
    return {
      title: "The symptom tracked one recorded operating-condition change",
      detail: "The recorded " + subject + " differed between " + baseline.conditions[axis] + " and " +
        changed.conditions[axis] + " while the other recorded conditions matched. The comparison localizes when the symptom occurs.",
      nextChecks: recommendedCheck(subject, "while varying that condition alone and measuring the relevant physical response"),
    };
  }
  return {
    title: "The operating observations do not isolate a single condition",
    detail: "The reported symptom differs, and the record leaves more than one operating variable changed or unconfirmed.",
    nextChecks: recommendedCheck(subject, "with the relevant setup held fixed and one condition varied at a time"),
  };
}
