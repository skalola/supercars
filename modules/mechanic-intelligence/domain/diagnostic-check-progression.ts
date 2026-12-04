export type ReportedCheckResult<Id extends string, Outcome extends string = "PASS" | "FAIL"> = {
  id: Id;
  outcome: Outcome;
  revisesPrior: boolean;
};

/** Resolve reported outcomes without promoting them to verified findings. */
export function resolveReportedCheckOutcomes<Id extends string, Outcome extends string>(reports: readonly ReportedCheckResult<Id, Outcome>[]) {
  const outcomes = new Map<Id, Outcome | "CONFLICTING">();
  for (const { id, outcome, revisesPrior } of reports) {
    const previous = outcomes.get(id);
    outcomes.set(id, !previous || previous === outcome || revisesPrior ? outcome : "CONFLICTING");
  }
  return outcomes;
}

export function nextDiagnosticCheck<Id extends string>(checks: readonly Id[], reports: readonly ReportedCheckResult<Id>[]) {
  const outcomes = resolveReportedCheckOutcomes(reports);
  const conflicting = checks.find((id) => outcomes.get(id) === "CONFLICTING");
  if (conflicting) return { status: "CLARIFY", id: conflicting } as const;
  const failed = checks.find((id) => outcomes.get(id) === "FAIL");
  if (failed) return { status: "VERIFY_REPORTED_FAILURE", id: failed } as const;
  const outstanding = checks.find((id) => outcomes.get(id) !== "PASS");
  return outstanding ? { status: "CHECK", id: outstanding } as const : { status: "ALL_REPORTED_PASSED" } as const;
}
