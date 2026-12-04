export type ReportedCheckResult<Id extends string> = {
  id: Id;
  outcome: "PASS" | "FAIL";
  revisesPrior: boolean;
};

/** Resolve reported outcomes without promoting them to verified findings. */
export function nextDiagnosticCheck<Id extends string>(checks: readonly Id[], reports: readonly ReportedCheckResult<Id>[]) {
  const outcomes = new Map<Id, "PASS" | "FAIL" | "CONFLICTING">();
  for (const { id, outcome, revisesPrior } of reports) {
    const previous = outcomes.get(id);
    outcomes.set(id, !previous || previous === outcome || revisesPrior ? outcome : "CONFLICTING");
  }

  const conflicting = checks.find((id) => outcomes.get(id) === "CONFLICTING");
  if (conflicting) return { status: "CLARIFY", id: conflicting } as const;
  const failed = checks.find((id) => outcomes.get(id) === "FAIL");
  if (failed) return { status: "VERIFY_REPORTED_FAILURE", id: failed } as const;
  const outstanding = checks.find((id) => outcomes.get(id) !== "PASS");
  return outstanding ? { status: "CHECK", id: outstanding } as const : { status: "ALL_REPORTED_PASSED" } as const;
}
