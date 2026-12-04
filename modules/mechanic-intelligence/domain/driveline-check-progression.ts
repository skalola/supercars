import { resolveReportedCheckOutcomes, type ReportedCheckResult } from "./diagnostic-check-progression";
import { measurementRevision } from "./measurement-report";

export const vibrationComparisonId = "compare-vibration-drive-and-coast";
type CoastOutcome = "FADES" | "PERSISTS";

const coasting = /\b(?:coast\w*|off (?:the )?(?:gas|throttle)|(?:lift\w*|let|letting) off)\b/i;
const fades = /\b(?:goes? away|went away|stops?|stopped|fades?|faded|eases?|eased|disappears?|disappeared)\b/i;
const persists = /\b(?:stays? the same|stayed the same|continues?|continued|persists?|persisted|still (?:shake\w*|shudder\w*|vibrat\w*|there)|same vibration)\b/i;
const uncertainOrUnrelated = /\b(?:if|maybe|might|think|whether|not|never|didn['’]t|doesn['’]t|brak\w*|cruise control)\b/i;
const sameSpeed = /\b(?:same|similar|matched) (?:road )?speed\b/i;
const sameGear = /\b(?:same|matched) (?:(?:road )?speed and )?gear\b/i;
const unmatched = /\b(?:different (?:speeds?|gears?)|slowed (?:down|first)|changed gears?|shifted (?:up|down)|went into neutral|not (?:at |in )?(?:the )?same)\b/i;

function readCoastOutcomes(message: string): ReportedCheckResult<typeof vibrationComparisonId, CoastOutcome>[] {
  return (message.match(/[^.!?;\n]+[.!?]?/g) ?? []).flatMap((clause) => {
    const revision = measurementRevision(clause);
    const report = revision?.text ?? clause;
    if (report.endsWith("?") || uncertainOrUnrelated.test(report) || !coasting.test(report)) return [];
    const outcomes: CoastOutcome[] = [];
    if (fades.test(report)) outcomes.push("FADES");
    if (persists.test(report)) outcomes.push("PERSISTS");
    return outcomes.map((outcome, index) => ({ id: vibrationComparisonId, outcome, revisesPrior: Boolean(revision) && index === 0 }));
  });
}

export function reportsVibrationComparison(message: string) {
  return readCoastOutcomes(message).length > 0 || sameSpeed.test(message) || sameGear.test(message) || unmatched.test(message);
}

export function getVibrationCheckProgress(message: string) {
  const outcome = resolveReportedCheckOutcomes(readCoastOutcomes(message)).get(vibrationComparisonId);
  if (!outcome) return;
  if (outcome === "CONFLICTING") return {
    detail: "The vibration reports disagree. Speed and gear changes can affect the comparison.",
    question: "In the latest comparison at about the same speed and gear, did the vibration fade or stay the same?",
    nextChecks: [],
  };
  const clauses = message.match(/[^.!?;\n]+[.!?]?/g) ?? [];
  const setupRevision = clauses.findLastIndex((clause) => {
    const revision = measurementRevision(clause);
    return revision && (revision.mode === "RETEST" || sameSpeed.test(clause) || sameGear.test(clause) || unmatched.test(clause));
  });
  const setup = clauses.slice(Math.max(0, setupRevision)).filter((clause) => !clause.endsWith("?")
    && !/\b(?:if|maybe|might|think|whether)\b/i.test(clause)).join(". ");
  if (!sameSpeed.test(setup) || !sameGear.test(setup) || unmatched.test(setup)) return {
    detail: "The throttle observation is useful. A similar road speed and the same gear help narrow which check comes next.",
    question: "From the drive you already took, were the road speed and gear about the same before and after you lifted off?",
  };
  return outcome === "FADES" ? {
    detail: "The vibration reportedly eased when you lifted off at about the same speed and gear. That makes a load-sensitive source worth checking first.",
    nextChecks: ["Share the comparison with a technician. Ask them to check the driven shafts and joints that apply to your vehicle and verify where the vibration starts before choosing a repair."],
    question: undefined,
  } : {
    detail: "The vibration reportedly continued at about the same speed and gear after you lifted off. That makes sources that rotate with the wheels worth checking early.",
    nextChecks: ["Share the comparison with a technician. Ask them to inspect the tires and wheels and check whether the same vibration follows road speed before choosing a repair."],
    question: undefined,
  };
}
