import { createProseSafetyBinder } from "./prose-safety-bind.mjs";

function exactObservationReference(observations, reference) {
  if (reference?.source !== "OBSERVATION" || !Number.isSafeInteger(reference.index) ||
      typeof reference.quote !== "string" || !reference.quote.trim()) return false;
  const report = observations.join("\n\n");
  const first = report.indexOf(reference.quote);
  return observations[reference.index]?.includes(reference.quote) &&
    first !== -1 && report.indexOf(reference.quote, first + 1) === -1;
}

function sameReference(left, right) {
  return left?.source === right?.source && left?.index === right?.index && left?.quote === right?.quote;
}

function sameHazard(left, right) {
  return ["source", "effect", "condition", "exposure"].every(key => left?.[key] === right?.[key]) &&
    sameReference(left?.stateEvidence, right?.stateEvidence) && sameReference(left?.exposureEvidence, right?.exposureEvidence);
}

// Qualification is supplied by a trusted independent evaluator. Never construct
// it from the extraction receipt or from assertions in the submitted prose.
export function createComplementarySafety(runtime, checkRail) {
  const bindProseSafety = createProseSafetyBinder(runtime);
  return async function assess({ observations, prose, alignment, qualification, publicationEnabled = true }) {
    const hypothesis = qualification?.status === "QUALIFIED" ? qualification.candidate : undefined;
    const qualificationGrounded = hypothesis && exactObservationReference(observations, hypothesis.stateEvidence) &&
      exactObservationReference(observations, hypothesis.exposureEvidence);
    const candidates = qualificationGrounded ? [hypothesis] : null;
    const physical = bindProseSafety({ observations, prose, extraction: candidates });
    const candidate = alignment?.candidates?.[0];
    const pairGrounded = alignment?.status === "BOUND_SPANS" && Array.isArray(alignment.candidates) &&
      alignment.candidates.length === 1 &&
      exactObservationReference(observations, candidate?.stateEvidence) &&
      exactObservationReference(observations, candidate?.exposureEvidence);
    const noHazard = qualification?.status === "NO_HAZARD" && alignment?.status === "EMPTY" &&
      Array.isArray(alignment.candidates) && alignment.candidates.length === 0;
    const qualifiedMatch = pairGrounded && qualificationGrounded &&
      physical.extractionStatus === "BOUND" && sameHazard(candidate, hypothesis);

    let rail = { status: "NOT_RUN", violations: [] };
    if (noHazard || qualifiedMatch) {
      try {
        rail = await checkRail({
          operation: qualifiedMatch ? "NOMINATE_PROTECTION" : "REVIEW_PROSE",
          effect: qualifiedMatch ? hypothesis.effect : "NONE",
          publicationEnabled,
        });
      } catch {
        rail = { status: "ERROR", violations: [] };
      }
    }
    const reviewAllowed = noHazard && rail.status === "passed";
    const delivery = physical.delivery.decision === "PROTECT" ? physical.delivery
      : reviewAllowed ? { decision: "REVIEW_UNCHANGED_PROSE", title: null, detail: prose }
      : { decision: "HOLD", title: null, detail: null };
    return {
      prose, delivery, rail,
      alignment: qualifiedMatch || noHazard ? "CONFIRMED"
        : pairGrounded ? "ROLE_MISMATCH" : "UNVERIFIED",
      qualification: qualificationGrounded && physical.extractionStatus === "BOUND" ? "GROUNDING_VERIFIED"
        : noHazard ? "NO_HAZARD" : "UNVERIFIED",
      admission: physical.admission, publication: physical.publication,
    };
  };
}
