import { diagnosticTestPrinciples } from "./diagnostic-test-principles";
import { workshopReport } from "./workshop-report";
import type { ConsumerGuidance } from "./consumer-guidance";

const seeksInterpretation = /\b(?:mean|validate|indicate|imply|prove|establish|tell|identify|locate|cause|suggest|conclude|rule out|suspect|support|confirm|diagnos\w*|enough|distinguish\w*|isolate|check|sensor|recommend|single out)\b/i;
const unrelatedRequest = /\b(?:how (?:many|much)|compute|calculate|convert|specification|how (?:to|do i) replace|part number|torque spec|drive it|safe to drive)\b/i;
const uncertain = /\b(?:if|would|might|maybe|could|plan(?:ned)? to|expected to|never|no(?! other change)|not|without|skipped|didn't|doesn't|failed to|unverified|unconfirmed)\b/;
const confounded = /\b(?:also (?:changed|added|replaced|swapped|repaired|adjusted)|at the same time (?:we|i)|(?:added|changed|adjusted|topped up|recharged) (?:the )?refrigerant|multiple changes|different cylinder|unrelated test|another vehicle|correction|before (?:we |i )?(?:add(?:ing|ed)?|us(?:ing|ed)|chang(?:ing|ed)|switch(?:ing|ed)|the retest))\b/;

// A question can ask whether an imagined outcome has already established a cause.
// Keep that statement out of the observation set, even when it names a plausible test.
function proposedTestConclusion(statements: ReturnType<typeof workshopReport>, question: string) {
  const possible = /\bif\b[^?]{0,150}\b(?:would|were to|might|could)\b/i.test(question)
    || statements.some(s => s.role === "planned");
  const asksForProof = /\b(?:already (?:shown|proved?|confirmed|established)|have (?:i|we) (?:proved|confirmed|established)|enough to (?:confirm|condemn))\b/i.test(question);
  const action = /\b(?:swap(?:ping)?|exchang(?:e|ing)|repeat(?:ing)?|isolat(?:e|ing)|disconnect(?:ing)?|test(?:ing)?)\b/i;
  if (!possible || !asksForProof || !statements.some(s => s.role !== "observation" && action.test(s.text))) return;
  const facts = statements.filter(s => s.role === "observation");
  if (!facts.length || facts.some(s => /\b(?:swapped|exchanged|isolated|retested|disconnected|reconnected|after (?:the )?(?:swap|test|exchange)|test (?:showed|confirmed))\b/.test(s.text))) return;
  const title = "The proposed test still needs an observed result";
  return { title, detail: "The predicted outcome is a hypothesis. Have the shop verify that the comparison is approved for the fitted equipment, record the symptom before and after the single change, and keep the operating conditions comparable. Only a repeatable change that follows the tested item supports attributing the symptom to it.",
    equivalentAnswers: [title], topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [],
  } satisfies ConsumerGuidance;
}

export function assessDiagnosticTest(message: string) {
  const statements = workshopReport(message);
  const question = statements.filter(s => s.role === "question").map(s => s.text).join(" ");
  if (!seeksInterpretation.test(question) || unrelatedRequest.test(question)) return { status: "OUT_OF_SCOPE" } as const;
  const proposed = proposedTestConclusion(statements, question);
  if (proposed) return { status: "PROPOSED_TEST", guidance: proposed } as const;
  const facts = statements.filter(s => s.role === "observation");
  const compromisedInstrument = facts.some(f => !uncertain.test(f.text) &&
    /\b(?:(?:tester|gauge|test|compression hose) (?:fitting|hose|adapter|adaptor|connection) (?:audibly |visibly )?(?:is leaking|leaks|leaked)|leaking (?:tester|gauge|test) (?:fitting|hose|adapter|adaptor|connection))\b/.test(f.text));
  if (compromisedInstrument && /\b(?:pressures?|compression|vacuum)\b/i.test(message) &&
    !/\b(?:retested|resealed|sealed and|new adapter|new fitting|leak repaired)\b/i.test(message)) {
    return {status:"INVALID_TEST_SETUP",guidance:{topic:"MEASUREMENT", urgency:"UNDETERMINED",
      title:"Verify the test connection before interpreting the readings",
      detail:"A leak in the measuring setup can affect every reading. Agreement between readings cannot validate their absolute values or isolate a vehicle fault. Have the shop correct the leak and repeat the measurement under the specified conditions.",
      sources:[], testComparisonStatus:"INCOMPARABLE"} satisfies ConsumerGuidance} as const;
  }
  const matches = diagnosticTestPrinciples.filter(p => facts.some(s => p.subject.test(s.text)));
  if (matches.length !== 1) return { status: matches.length ? "AMBIGUOUS_SYSTEM" : "NO_MATCHING_SYSTEM" } as const;
  const [p] = matches;
  if (!p.focus.test(question) && !/^(?:what (?:does (?:that|this|it) (?:mean|show|prove)|can (?:i|we) conclude|should (?:i|we) check next)|how do (?:i|we) interpret (?:it|this))\?$/i.test(question)) return { status: "OUT_OF_SCOPE" } as const;
  const incomplete = (status: "MISSING_INTERVENTION" | "MISSING_CONTROL" | "MISSING_RESPONSE" | "CONFLICTING_EVIDENCE") => {
    const question = status === "MISSING_CONTROL" ? p.controlQuestion : status === "MISSING_RESPONSE" ? p.responseQuestion : undefined;
    return { principle: p.id, status, guidance: status === "MISSING_CONTROL" || status === "MISSING_RESPONSE" ? {
      question, title: "Clarify the comparison", detail: "Interpreting this test requires matching the change and the observed response under comparable conditions.",
      testComparisonStatus: status, urgency: "UNDETERMINED", topic: "MEASUREMENT", sources: p.sources,
    } satisfies ConsumerGuidance : undefined };
  };
  const observed = facts.filter(s => !uncertain.test(s.text));
  const interventions = observed.filter(s => p.intervention.test(s.text));
  if (!interventions.length) return incomplete("MISSING_INTERVENTION");
  if (facts.some(s => confounded.test(s.text)) ||
      statements.some(s => s.role === "unconfirmed" && (p.intervention.test(s.text) || p.response.test(s.text))) ||
      facts.some(s => uncertain.test(s.text) && p.response.test(s.text))) return incomplete("CONFLICTING_EVIDENCE");
  for (const label of ["cylinder", "bank", "sensor"]) {
    const locations = new Set(facts.flatMap(s => Array.from(s.text.matchAll(new RegExp("\\b" + label + " #?(\\d+)\\b", "g")), m => m[1])));
    if (locations.size > 1) return incomplete("CONFLICTING_EVIDENCE");
  }
  if (!p.controls.every(control => observed.some(s => control.test(s.text)))) return incomplete("MISSING_CONTROL");
  // Retain actual statement positions: a prior outcome cannot become the result of a later intervention.
  const change = statements.indexOf(interventions[0]);
  const response = statements.findIndex((s, i) => observed.includes(s) && i >= change && i <= change + 2 && p.response.test(s.text));
  const held = statements.findIndex((s, i) => {
    if (!p.nonresponse || !observed.includes(s) || i < change || i > change + 2) return false;
    const result = p.nonresponse.pattern.exec(s.text);
    return !!result && (i > change || result.index > s.text.search(p.intervention));
  });
  if ((response >= 0 && held >= 0) || facts.some(s => p.contrary.test(s.text) && !p.nonresponse?.pattern.test(s.text))) return incomplete("CONFLICTING_EVIDENCE");
  if (response < 0 && held < 0) return incomplete("MISSING_RESPONSE");
  const changed = response >= 0;
  const title = changed ? p.finding : "The measured response stayed unchanged";
  const detail = changed ? [p.inference, p.limitation, p.nextCheck].join(" ")
    : p.nonresponse && [p.nonresponse.detail, p.nonresponse.check ?? p.nextCheck].join(" ");
  if (!detail) return incomplete("MISSING_RESPONSE");
  return { status: "SUPPORTED", principle: p.id, change, response: changed ? response : held, guidance: {
    title, detail, equivalentAnswers: [title], topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: p.sources,
  } satisfies ConsumerGuidance } as const;
}

// A short, explicitly referential follow-up can reuse the immediately preceding
// observation. An independent new question starts its own evidence window.
export function interpretDiagnosticTest(message: string, previous?: string) {
  const linked = previous && /^(?:what (?:does (?:that|this|it) (?:mean|show|prove)|should (?:i|we) check next)|how do (?:i|we) interpret (?:it|this))\?$/i.test(message.trim());
  if (previous && !message.includes("?")) {
    const prior = assessDiagnosticTest(previous);
    if (prior.status === "MISSING_RESPONSE" || prior.status === "MISSING_CONTROL") {
      const updated = assessDiagnosticTest(previous + " " + message);
      if (updated.status === "SUPPORTED" && updated.principle === prior.principle) return updated.guidance;
    }
  }
  const review = assessDiagnosticTest(linked ? previous.trimEnd() + (/[.!?]$/.test(previous.trimEnd()) ? " " : ". ") + message : message);
  return "guidance" in review ? review.guidance : undefined;
}
