import { nextDiagnosticCheck, type ReportedCheckResult } from "./diagnostic-check-progression";
import { measurementRevision } from "./measurement-report";

export const overnightBatteryCheckIds = {
  battery: "verify-parked-battery-output",
  charging: "verify-battery-side-charge",
  parkedCurrent: "verify-battery-charge-sleep",
} as const;
const { battery, charging, parkedCurrent } = overnightBatteryCheckIds;
const checks = [battery, charging, parkedCurrent] as const;
type CheckId = (typeof checks)[number];

const resultPattern = /\b(battery(?: (?:load|output))?|alternator|charging system)(?: (?:test|was|has|had))*(?:\s*:\s*|\s+)(?:it )?(passed|failed|test(?:s|ed)? (?:good|bad|normal))\b/gi;
const hypothetical = /\b(?:if|maybe|might|think|whether)\b/i;
const uncertain = /\b(?:not|never|didn['’]t|hasn['’]t|last (?:month|year))\b/i;
const nextTest = /\band\s+(?=(?:the\s+)?(?:battery|alternator|charging system)\b)/i;
const otherBattery = /\b(?:traction|high[- ]voltage|(?:24|48)\s*[- ]?\s*(?:v|volts?)) battery\b/i;

export function readStartingCheckResults(message: string): ReportedCheckResult<CheckId>[] {
  return message.split(/[.!?;\n]|\bbut\b/i).flatMap((clause) => {
    const revision = measurementRevision(clause);
    const report = revision?.text ?? clause;
    if (hypothetical.test(report) || otherBattery.test(report)) return [];
    return report.split(nextTest).filter((part) => !uncertain.test(part))
      .flatMap((part) => [...part.matchAll(resultPattern)].map(([, target, result]) => ({
        id: target.toLowerCase().startsWith("battery") ? battery : charging,
        outcome: /\b(?:failed|bad)\b/i.test(result) ? "FAIL" : "PASS",
        revisesPrior: Boolean(revision),
      })));
  });
}

export function getStartingCheckProgress(message: string) {
  const reports = readStartingCheckResults(message);
  if (!reports.length) return undefined;
  const next = nextDiagnosticCheck(checks, reports);
  if (next.status === "ALL_REPORTED_PASSED") return undefined;
  const label = next.id === battery ? "battery" : "charging-system";

  if (next.status === "CLARIFY") return {
    detail: `The reported ${label} test results disagree. The applicable result needs to be clear before moving to parked-current checks.`,
    question: `What did the latest ${label} test show?`,
    nextChecks: [],
  };
  if (next.status === "VERIFY_REPORTED_FAILURE") return {
    detail: `A reported ${label} test failure gives the shop a result to verify before investigating overnight draw.`,
    nextChecks: [`Ask for the ${label} test printout and which step failed. Have the technician verify the failed condition and its cause before choosing any replacement.`],
  };
  if (next.id === parkedCurrent) return {
    detail: "Passing battery and charging tests shifts attention to what happens while the vehicle is parked.",
    nextChecks: ["Ask for a parked-current test after the modules go to sleep, using the waiting period and current limit for your vehicle. Mention accessories and recent electrical work that might keep a circuit awake."],
  };
  return {
    detail: "An overnight loss needs the battery condition and charging system checked before the shop can isolate parked-current draw.",
    question: `What did the ${label} test show?`,
    nextChecks: [],
  };
}
