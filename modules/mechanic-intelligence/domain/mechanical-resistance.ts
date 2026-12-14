import { physicalActionSafety } from "./physical-action-safety";
import { workshopReport, type ReportStatement } from "./workshop-report";

function projectMechanicalEvidence(evidence: readonly ReportStatement[]) {
  const observations = evidence.filter(clause => clause.role === "observation").map(clause => clause.text);
  const detached = /\b(?:motor|actuator|drive) (?:was |is |remained )?(?:disconnected|decoupled|uncoupled|isolated|detached|removed)\b/i;
  const manual = /\b(?:manual(?:ly)?|by hand|hand (?:input|effort|force|torque)|(?:felt|felt for) (?:extra|greater|more|increased) resistance)\b/i;
  const rated = /\b(?:rated|rating|nominal|maximum|target|assumed)\b/i;
  const manualEvidence = observations.filter(text => manual.test(text) && !rated.test(text));
  return { observations: observations.join(". "), detached, manualEvidence };
}

export function mechanicalResistance(turns: readonly string[]) {
  if (!turns.length || turns.length > 8 || turns.join(" ").length > 1800 ||
      physicalActionSafety(turns)?.urgency === "IMMEDIATE") return;
  const clauses = turns.flatMap(workshopReport);
  const questionStart = clauses.findLastIndex(clause => clause.role !== "question") + 1;
  const question = clauses.slice(questionStart).map(clause => clause.text).join(" ");
  if (!/\b(?:locali[sz]\w*|what (?:does|do|finding)|which (?:physical |mechanical )?path|establish|prove|isolate|distinguish|rule out)\b/i.test(question) ||
      !/\b(?:motor|actuator|drive|mechanical|resistance|binding|load)\b/i.test(question) ||
      /\b(?:safe|how (?:do|can|should)|bypass|repair procedure|part number)\b/i.test(question)) return;
  const evidence = clauses.slice(0, questionStart);
  if (evidence.some(clause => clause.role === "planned" || clause.role === "question" || clause.role === "unconfirmed")) return;
  const { observations, detached, manualEvidence } = projectMechanicalEvidence(evidence);
  const detachedBench = /\b(?:bench|fixture)\b/i.test(observations) &&
    (detached.test(observations) ||
      /\b(?:without (?:the )?(?:installed|vehicle|operating) (?:loads?|calibration|conditions)|unloaded|removed from (?:the )?vehicle|pulled .{0,40} and checked|no [a-z-]+ mass attached)\b/i.test(observations));
  const inService = /\b(?:loaded[- ](?:operation|drive)|installed (?:loads?|[a-z-]+(?: and [a-z-]+)? engaged)|in (?:the )?vehicle|in service|installed conditions)\b/i.test(observations + " " + question);
  if (detachedBench && inService && /\b(?:moved|travelled|traveled|operated|ran|motion was) freely\b/i.test(observations)) return {
    title: "Free bench motion does not establish installed performance",
    detail: "Movement was observed in the unloaded bench setup. That does not rule out an actuator or system fault when installed under load or with different feedback, energized controls or calibration.",
    nextChecks: ["Compare observed response, command and relevant feedback under the reported installed load and calibration state using the applicable procedure."],
  };
  if (!manualEvidence.length || !detached.test(observations) ||
      !/\b(?:repeated\w*|reproduc\w*|each|same (?:narrow )?(?:point|region|section|spot|position|range))\b/i.test(observations)) return;
  const manualReport = manualEvidence.join(". ");
  const readings = [...manualReport.matchAll(/(\d+(?:\.\d+)?)\s*n\s*[·⋅.]?\s*m\b/gi)];
  const measuredGradient = readings.some((reading, i) => i > 0 && Number(reading[1]) > 0 &&
      Number(reading[1]) !== Number(readings[i - 1][1]) &&
      /\b(?:most|rest|elsewhere)\b/i.test(manualReport.slice(readings[i - 1].index, reading.index)) &&
      /\b(?:point|region|section|spot|position|range)\b/i.test(manualReport.slice(reading.index, reading.index! + 60)));
  const reportedGradient = /\b(?:more|higher|greater|increased) (?:manual |hand )?(?:effort|force|torque|resistance)\b[^.;]{0,75}\b(?:point|region|section|spot|position|range|part of travel)\b[^.;]{0,30}\b(?:elsewhere|than (?:the )?(?:rest|other))\b/i.test(observations);
  const localizedFeel = manualEvidence.some(text =>
    /\b(?:felt|experienced|required) (?:extra|greater|more|increased) resistance only (?:near|at|within|during)\b/i.test(text) &&
    !/\b(?:did not|never|might|could|expected)\b/i.test(text));
  if (!measuredGradient && !reportedGradient && !localizedFeel) return;
  return {
    title: "Resistance is localized to the tested mechanical path",
    detail: "Manual input repeatedly required different effort in a specific travel region with the motor disconnected. That localizes resistance to the tested mechanical path but does not identify the resisting part or prove a failed motor. A listed motor rating is not a measurement of its output.",
    nextChecks: ["Use the applicable inspection procedure to localize the mechanical resistance and evaluate actual powered output separately if still needed."],
  };
}
