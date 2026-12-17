// Development ablation of proposal selection at the shared verifier boundary.
// Candidates are deterministic hypotheses over observed operand identities.
// This deliberately does not attribute simulated nominations to a language model.
import assert from "node:assert/strict";
import {verifyPairedFindings, type PairedFinding, type PairedObligation} from "../../../modules/mechanic-intelligence/domain/verify-paired-findings";

type Policy = "first" | "revise" | "both" | "adaptive";
const policies: Policy[] = ["first", "revise", "both", "adaptive"];
const rows = [];
for (const dimension of ["kPa", "rpm"]) {
  for (const gain of [0.25, 1, 4]) {
    for (const firstSensor of ["upstream", "downstream"]) {
      const values = new Map([["upstream", 120], ["downstream", 120 * gain]]);
      const goals: PairedObligation[] = [
        {operation:"site_ratio", operands:["downstream","upstream"], unit:"1"},
        {operation:"difference", operands:["downstream","upstream"], unit:dimension}
      ];
      const readings = [firstSensor, firstSensor === "upstream" ? "downstream" : "upstream"];
      function nominate(ids: string[]): PairedFinding[] {
        const [a,b] = ids.map(id => values.get(id)!);
        return [
          {op:"site_ratio", args:ids, value:a/b, unit:"1", ok:true},
          {op:"difference", args:ids, value:a-b, unit:dimension, ok:true}
        ];
      }
      for (const policy of policies) {
        const attempt = (ids:string[]) => {
          const findings = nominate(ids);
          return {findings, feedback:verifyPairedFindings(goals, values, findings)};
        };
        const tried = [attempt(readings)];
        if (policy === "both") tried.push(attempt(readings.slice().reverse()));
        if ((policy === "revise" || policy === "adaptive") && !tried[0].feedback.complete) {
          // Feedback carries the unmet goal's evidence identities. A revision
          // must still execute and pass the full verifier before publication.
          const missing = tried[0].feedback.checks.find(c => c.outcome === "MISSING_OR_AMBIGUOUS_FINDING");
          if (missing) tried.push(attempt([...missing.goal.operands]));
        }
        const chosen = tried.find(r => r.feedback.complete);
        if (chosen) assert.deepEqual(chosen.findings.map(f => f.value), [gain, 120*(gain-1)]);
        rows.push({dimension, gain, firstSensor, policy, candidates:tried.length,
          correct:!!chosen, outcomes:tried.map(t=>t.feedback.checks.map(c=>c.outcome))});
      }
    }
  }
}
console.log(JSON.stringify({scope:"deterministic operand nomination; one ambiguity; revision and adaptive have the same eligibility on this bench", rows}, null, 2));
