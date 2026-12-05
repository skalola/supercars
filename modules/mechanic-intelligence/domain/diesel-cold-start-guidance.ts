import type { ConsumerGuidance } from "./consumer-guidance";
import { resolveReportedCheckOutcomes, type ReportedCheckResult } from "./diagnostic-check-progression";
import { dieselColdStartChecks, fuelAndDieselReferences } from "./fuel-and-diesel-evidence";
import { measurementRevision } from "./measurement-report";

const diesel = /\b(?:diesel|duramax|tdi|power\s*stroke)\b/i;
const cold = /\b(?:cold|freezing|below freezing|frosty)\b/i;
const startingProblem = /\b(?:(?:hard|difficult) (?:to start|start(?:ing)?)|struggl\w* to start|(?:won['’]t|doesn['’]t|didn['’]t|can['’]t) start|no[- ]start|(?:crank\w*|turns? over)\b[^.!?]{0,35}\b(?:slow\w*|takes? a long time|without starting)|(?:no crank|slow crank(?:ing)?))\b/i;
const crankSpeedPatterns = {
  SLOW: /\b(?:slow crank(?:ing)?|(?:crank\w*|turn(?:s|ed)? over) (?:very )?slow(?:ly)?)\b/i,
  NORMAL: /\b(?:normal cranking speed|(?:crank\w*|turn(?:s|ed)? over) (?:normally|at (?:its |the )?(?:normal|usual) speed))\b/i,
  NONE: /\b(?:no crank|(?:won['’]t|doesn['’]t|didn['’]t) crank(?: at all)?\b(?!\s+(?:normally|slowly|fast))|(?:only|just) clicks?|(?:starter|engine|it) (?:is|stays|was) silent)\b/i,
};
type CrankSpeed = keyof typeof crankSpeedPatterns;

function readCrankSpeed(message: string): ReportedCheckResult<"crank-speed", CrankSpeed>[] {
  return (message.match(/[^.!?;\n]+[.!?]?/g) ?? []).flatMap((clause) => {
    const revision = measurementRevision(clause);
    const report = revision?.text ?? clause;
    if (clause.endsWith("?") || /\b(?:if|whether|maybe|might|think|never|not)\b/i.test(report)) return [];
    const matches = (Object.keys(crankSpeedPatterns) as CrankSpeed[]).filter((speed) => crankSpeedPatterns[speed].test(report));
    return matches.map((outcome, index) => ({ id: "crank-speed", outcome, revisesPrior: Boolean(revision) && index === 0 }));
  });
}

export function reportsDieselColdCranking(message: string) {
  return readCrankSpeed(message).length > 0;
}

export function isDieselColdStartIssue(message: string) {
  return diesel.test(message) && cold.test(message) && startingProblem.test(message);
}

export function getDieselColdStartGuidance(message: string): ConsumerGuidance | undefined {
  if (!isDieselColdStartIssue(message)) return undefined;
  const speed = resolveReportedCheckOutcomes(readCrankSpeed(message)).get("crank-speed");
  const base = {
    urgency: "UNDETERMINED", pendingCheck: "DIESEL_COLD_CRANK",
    sources: fuelAndDieselReferences(["fordDieselColdStart"]),
  } as const;
  if (!speed || speed === "CONFLICTING") return {
    ...base,
    title: "Separate cranking speed from a cold-start fault",
    detail: speed === "CONFLICTING"
      ? "The reports describe different cranking speeds. The most recent cold attempt will help choose the first check."
      : "A diesel that turns slowly needs a different first check from one that turns at normal speed and takes too long to start.",
    question: "On the last cold attempt, did the engine crank slowly, crank at its normal speed, or just click or stay silent?",
  };
  if (speed === "SLOW" || speed === "NONE") return {
    ...base,
    title: "Check the starting circuit first",
    detail: "The engine reportedly turns slowly or does not crank. Have the starting circuit checked before evaluating cold-start heating or fuel delivery.",
    nextChecks: ["Ask the shop to check the starting battery under load and inspect its connections and the starter circuit. Use observations from the attempt you already made."],
  };
  const { preheat, fuel } = dieselColdStartChecks;
  return {
    ...base,
    title: "Check diesel preheat and fuel delivery",
    detail: "The engine reportedly cranks at its usual speed. A preheat light can indicate that the system was commanded without proving it produced heat.",
    nextChecks: [preheat.action, fuel.action, "Follow your owner’s manual for starting. Avoid starting fluid and leave fuel lines closed."],
    sources: fuelAndDieselReferences([...new Set([...preheat.sources, ...fuel.sources])]),
  };
}
