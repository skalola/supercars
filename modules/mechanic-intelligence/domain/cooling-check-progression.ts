import { nextDiagnosticCheck, type ReportedCheckResult } from "./diagnostic-check-progression";
import { measurementRevision } from "./measurement-report";

export const coolantPressureCheckId = "trace-coolant-loss";

const pressureTest = /\b(?:pressure (?:hold )?test|hold test)\b(?:\s*:\s*|\s+)(?:it |was )?(passed|failed|held pressure|lost pressure|dropped pressure|didn['’]t hold pressure|did not hold pressure)\b/gi;
const questionOrUncertain = /\b(?:if|might|maybe|think|whether|should|could|would)\b/i;
const differentTest = /\b(?:fuel|oil|brake|tire|tyre|compression|cylinder|cap|heater core|egr cooler)\b/i;

export function readCoolantPressureResults(message: string): ReportedCheckResult<typeof coolantPressureCheckId>[] {
  return (message.match(/[^.!?;\n]+[.!?]?/g) ?? []).flatMap((clause) => {
    const revision = measurementRevision(clause);
    const text = revision?.text ?? clause;
    if (clause.endsWith("?") || questionOrUncertain.test(text) || differentTest.test(text)) return [];
    return [...text.matchAll(pressureTest)].map(([, outcome]) => ({
      id: coolantPressureCheckId,
      outcome: /^(?:passed|held pressure)$/i.test(outcome) ? "PASS" : "FAIL",
      revisesPrior: Boolean(revision),
    }));
  });
}

export function getCoolingLossProgress(message: string) {
  const next = nextDiagnosticCheck([coolantPressureCheckId], readCoolantPressureResults(message));
  if (next.status === "CLARIFY") return {
    detail: "The reported pressure-test results disagree. The applicable result needs to be clear before it can guide the leak inspection.",
    question: "What did the latest pressure test of the affected coolant circuit show?",
    nextChecks: [],
  };
  if (next.status === "VERIFY_REPORTED_FAILURE") return {
    detail: "The reported pressure loss gives the shop a result to verify. A pressure drop alone leaves the leak location open.",
    nextChecks: ["Ask the shop to verify the pressure loss against the procedure for the affected circuit and trace any visible coolant leak. If the exterior inspection is inconclusive, ask which vehicle-specific check would distinguish the remaining paths. Leave hot caps closed."],
  };
  if (next.status === "ALL_REPORTED_PASSED") return {
    detail: "The circuit reportedly held pressure during that test. Coolant that continues to disappear still needs an explanation, including a leak that occurs under different conditions.",
    nextChecks: ["Share when the cold level drops and which circuit was tested. Ask the shop to check whether the test covered the conditions when the loss occurs and whether the cap was checked separately. Leave hot caps closed."],
  };
}
