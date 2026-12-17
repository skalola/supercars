import { operandComponent, requestedComponent } from "./component-binding";
import { compareInterventionConditions } from "../intervention-result";
import { describeProblem } from "./problem";

const conditions = {
  repairState: {
    "before repair": /\b(?:before|prior to) (?:the )?repair\b/i,
    "after repair": /\b(?:after|following) (?:the )?repair\b/i,
  },
  load: {
    unloaded: /\b(?:unloaded|no[- ]load|open[- ]circuit|off[- ]load)\b/i,
    loaded: /\b(?:under (?:electrical |mechanical )?load|while loaded|full load|loaded operation|loaded test|loaded pull|uphill)\b/i,
  },
  temperature: {
    cold: /\bcold\b/i,
    warm: /\bwarm\b/i,
    hot: /\bhot\b/i,
  },
  operation: {
    idle: /\bidl(?:e|ing)\b/i,
    cranking: /\bcranking\b/i,
    acceleration: /\baccelerat(?:ion|ing)\b/i,
    cruise: /\bcruis(?:e|ing)\b/i,
  },
};

export function operatingConditions(text: string) {
  if (/\b(?:not|never|without|unless|instead of|or)\b/i.test(text)) return;
  const result: Record<string, string> = {};
  for (const [dimension, states] of Object.entries(conditions)) {
    const matched = Object.entries(states).filter(([, pattern]) => pattern.test(text));
    if (matched.length > 1) return;
    if (matched.length === 1) result[dimension] = matched[0][0];
  }
  const speed = new Set([...text.matchAll(/\b(\d+(?:\.\d+)?)\s*(mph|km\/h|kph)\b/gi)]
    .map(match => String(Number(match[1])) + (match[2].toLowerCase() === "mph" ? " mph" : " km/h")));
  if (speed.size > 1) return;
  for (const value of speed) result.roadSpeed = value;
  const rpm = new Set([...text.matchAll(/\bat (\d+(?:\.\d+)?)\s*rpm\b/gi)].map(match => String(Number(match[1]))));
  if (rpm.size > 1) return;
  for (const value of rpm) result.engineSpeed = value + " rpm";
  const gear = new Set([...text.matchAll(/\b(?:in gear|in) (\d+)(?:st|nd|rd|th)?(?: gear|(?=\s|[.!?]|$))/gi)]
    .filter(match => /gear/i.test(match[0]))
    .map(match => String(Number(match[1]))));
  if (gear.size > 1) return;
  for (const value of gear) result.gear = "gear " + value;
  return result;
}

function observationConditions(fragment: string, sentence: string) {
  const local = operatingConditions(fragment);
  return local && Object.keys(local).length ? local : operatingConditions(sentence);
}

function unconfirmedConditions(expected: Record<string, string>, observed: Record<string, string> = {}) {
  return Object.fromEntries(Object.entries(expected).filter(([axis, value]) => observed[axis] !== value));
}

export function operatingEvidenceGap(turns: readonly string[]) {
  const latest = turns.at(-1);
  if (!latest || turns.join(" ").length > 3500 ||
      !/\b(?:loaded|load|unloaded|open[- ]circuit|cold|warm|hot|idle|cranking|acceleration|cruise|rpm|gear|repair)\b/i.test(latest)) return;
  const problem = describeProblem(turns);
  if (!problem.explicitRequest || !problem.target || !problem.active.length ||
      !/\b(?:actual|measured|calculate|determine|what|how much)\b/i.test(problem.ask)) return;
  const requested = operatingConditions(problem.ask);
  if (!requested || !Object.keys(requested).length) return;
  const reported = problem.active.filter(observation => !observation.sentence.endsWith("?"));
  const relevant = reported.filter(observation => observation.dimension === problem.target &&
    ["MEASUREMENT", "REPORTED"].includes(observation.role));
  if (!relevant.length || relevant.length !== reported.length) return;
  const candidates = relevant.map(observation => {
    const observed = observationConditions(observation.fragment, observation.sentence) ?? {};
    return {
      observation: observation.id, observed, unconfirmed: unconfirmedConditions(requested, observed),
      comparison: compareInterventionConditions({ baseline: requested, retest: observed }),
    };
  });
  if (candidates.some(candidate => candidate.comparison === "comparable")) return;
  return {
    title: "The requested operating measurement is undetermined",
    detail: "Obtain " + problem.target + " for the same component at the requested operating point (" +
      Object.values(requested).join(", ") + "). The reported readings do not confirm that condition.",
    status: "MISSING_EVIDENCE" as const,
    calculations: [],
    request: { kind: "OPERATING_CONDITION_COMPARISON", target: problem.target, requested, candidates },
  };
}

// Check the observations actually used by a calculation. A passive or nominal
// parameter can be valid across conditions, but a reported operating reading
// cannot silently stand in for an explicitly different operating point.
export function incompatibleOperatingOperands(
  problem: ReturnType<typeof describeProblem>, references: readonly unknown[],
) {
  const requested = operatingConditions(problem.ask);
  if (!requested || !Object.keys(requested).length ||
      /\b(?:difference|change|compare|between|before and after)\b/i.test(problem.ask)) return;
  for (const observation of problem.active) {
    if (!references.includes(observation.id) || !["MEASUREMENT", "REPORTED"].includes(observation.role) ||
        !["voltage", "current", "power", "rotation", "speed", "temperature", "pressure", "flow"].includes(observation.dimension)) continue;
    const observed = observationConditions(observation.fragment, observation.sentence);
    if (!observed || compareInterventionConditions({baseline: requested, retest: observed}) !== "incomparable") continue;
    const unconfirmed = unconfirmedConditions(requested, observed);
    return {
      target: problem.target ?? "operating result",
      detail: "The calculation uses " + observation.quote + " from a different operating point. Obtain " +
        observation.dimension + " for the same component under " + Object.values(requested).join(", ") +
        " conditions. Unconfirmed: " + Object.values(unconfirmed).join(", ") + ".",
    };
  }
}

// Verification compares the same observed behavior before and after a repair.
// The result establishes the reported retest outcome, independent of attribution.
export function repairVerification(turns: readonly string[]) {
  const latest = turns.at(-1);
  if (!latest || turns.length > 8 || turns.join(" ").length > 1800 ||
      /\b(?:safe|drive|tow|smoke|fire|injury|procedure)\b/i.test(latest)) return;
  const question = latest.trim().split(/(?<=[.!?])\s+/).at(-1) ?? "";
  const causal = /\b(?:cause|caused|causation|responsible|attribut\w*)\b/i.test(question);
  if (!/\b(?:verify|confirm|establish|verified|confirmed|prove)\b/i.test(question) ||
      (!causal && !/\b(?:repair|fix|resolved|retest)\b/i.test(question))) return;
  const statements = turns.flatMap(turn => turn.split(/(?<=[.!?])\s+/)).filter(clause => !clause.endsWith("?"));
  const pattern = /^(before|after) (?:the )?repair[,]? (?:the )?([a-z][a-z0-9# -]{1,65}?) (?:(?:was|is) (present|absent|observed)|did (not recur|recur))\b(.*)$/i;
  const observations = statements.flatMap(statement => {
    const match = pattern.exec(statement.trim());
    if (!match) return [];
    const [, timing, subject, adjective, recurrence, context] = match;
    const outcome = /^(?:absent|not recur)$/i.test(adjective ?? recurrence) ? "absent" : "present";
    return [{ timing: timing.toLowerCase(), subject: subject.toLowerCase(), outcome,
      conditions: operatingConditions(context), statement }];
  });
  const initial = observations.filter(item => item.timing === "before" && item.outcome === "present");
  const retest = observations.filter(item => item.timing === "after");
  if (initial.length !== 1 || retest.length > 1) return;
  const baseline = initial[0];
  const sample = retest[0];
  const targetComponent = requestedComponent(question);
  const baselineComponent = targetComponent && operandComponent(baseline.subject, targetComponent.kind);
  const differentTarget = Boolean(baselineComponent?.id && baselineComponent.id !== targetComponent?.id);
  const comparison = !differentTarget && baseline.conditions && sample?.conditions && baseline.subject === sample.subject ?
    compareInterventionConditions({baseline: baseline.conditions, retest: sample.conditions}) : "missing";
  const established = comparison === "comparable";
  const absent = established && sample.outcome === "absent";
  const conditionDescription = Object.values(baseline.conditions ?? {}).join(", ");
  const unconfirmed = unconfirmedConditions(baseline.conditions ?? {}, sample?.conditions);
  const requirement = differentTarget ?
    "Obtain before and after observations of the same symptom for the " + targetComponent?.id + " under comparable operating conditions." :
    "Observe whether the " + baseline.subject + " is present after the repair under the original conditions" +
    (conditionDescription ? " (" + conditionDescription + ")." : ". Establish those conditions from the original test record.") +
    (sample && sample.subject !== baseline.subject ? " The retest describes " + sample.subject + "." : "") +
    (sample && Object.keys(unconfirmed).length ? " Confirm " + Object.values(unconfirmed).join(", ") + " in the retest." : "");
  if (established && causal) return {
    title: "The retest establishes the outcome for that run",
    detail: "To attribute the outcome to a specific change, isolate that change under the same operating conditions and check other plausible causes.",
    status: "MISSING_EVIDENCE" as const, calculations: [],
    request: {kind: "REPAIR_VERIFICATION", baseline, retest: sample, comparison, unconfirmed, attribution: "UNESTABLISHED"},
  };
  return {
    title: !established ? "Repair verification requires a comparable retest" :
      absent ? "The symptom was absent in the comparable retest" : "The symptom persisted in the comparable retest",
    detail: established ?
      "The before and after observations describe the same symptom under " + conditionDescription +
      " conditions. This verifies the observed outcome for that retest." : requirement,
    status: established ? "VALIDATED" as const : "MISSING_EVIDENCE" as const,
    calculations: [],
    request: {kind: "REPAIR_VERIFICATION", baseline, retest: sample, comparison, unconfirmed},
  };
}
