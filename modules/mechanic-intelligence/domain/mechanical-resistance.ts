import { bindPhysicalMeasurements, projectPhysicalContext } from "./physical-measurement-binding";
import { physicalActionSafety } from "./physical-action-safety";
import { workshopReport, type ReportStatement } from "./workshop-report";

function projectMechanicalEvidence(evidence: readonly ReportStatement[]) {
  const observations = evidence.filter(clause => clause.role === "observation").map(clause => clause.text);
  const detached = /\b(?:(?:motor|actuator|drive)(?: assembly)? (?:was |is |remained )?(?:disconnected|decoupled|uncoupled|isolated|detached|removed|no longer connected)|(?:remove[d]?|disconnect(?:ed)?|decouple[d]?|uncouple[d]?|detach(?:ed)?) (?:the )?(?:motor|actuator|drive)(?: assembly)? (?:from|before)|(?:disconnected|decoupled|detached|separated|uncoupled) from (?:its |the )?(?:motor|actuator|drive)|without (?:the )?(?:motor|actuator|drive) (?:attached|engaged|connected|in place))\b/i;
  const manual = /\b(?:manual(?:ly)?|by hand|hand (?:input|effort|force|torque)|(?:felt|felt for) (?:extra|greater|more|increased) resistance)\b/i;
  const rated = /\b(?:rated|rating|nominal|maximum|target|assumed)\b/i;
  const manualEvidence = observations.flatMap(text => text.split(/\s+\b(?:but|whereas)\b\s+|,\s+(?=(?:the |a )?(?:manual|hand|actual|measured|rated|nameplate|label)\b)/i))
    .filter(text => manual.test(text) && !rated.test(text) &&
      !/\b(?:not (?:measured|recorded|observed)|never (?:measured|recorded|observed)|would|could|hypothetical|expected|assumed)\b/i.test(text));
  const joined = observations.join(". ");
  const separation = /\b(?:separated|uncoupled|disconnected|removed|detached) (?:an? |the )?([a-z-]+(?: [a-z-]+){0,4}?) from (?:its |the |an? )?[a-z-]+(?: [a-z-]+){0,4}(?=[.,;]|$)/i.exec(joined);
  const separatedName = separation?.[1].split(" ").at(-1);
  const explicitRemoval = Boolean(separatedName && manualEvidence.some(text =>
    (text.includes("with the " + separatedName + " removed") || text.includes("with the " + separatedName + " disconnected")) &&
    !/\b(?:not|never|might|could)\b/i.test(text)));
  const ratingOwner = observations.flatMap(text => [...text.matchAll(
    /\b(?:the |a )?([a-z-]+(?: [a-z-]+){0,3}?) (?:has|carries|lists|shows|was given) (?:the |a )?(?:(?:(?:listed|nominal|specified|nameplate)(?: maximum| rated)?|maximum|rated) (?:thrust|torque|force|output)|(?:nominal |listed |nameplate )?rating)\b/gi,
  )]).map(match => match[1].trim().toLowerCase());
  const boundIsolation = manualEvidence.some(text => {
    if (/\b(?:not|never|might|could|planned|without (?:checking|confirming))\b/i.test(text)) return false;
    const isolation = /\bwith (?:the |a )?([a-z-]+(?: [a-z-]+){0,3}?) (?:uncoupled|decoupled|disconnected|detached|removed) from (?:its |the |a )?(?:[a-z-]+ ){0,3}(?:linkage|assembly|guide|mount|load|mechanism)\b/i.exec(text);
    return Boolean(isolation && ratingOwner.includes(isolation[1].trim().toLowerCase()));
  });
  const observedSeparation = observations.some(text => detached.test(text) &&
    !/\b(?:not|never|didn't|wasn't|weren't|could|might|should|plan)\b/i.test(text.replace(/no longer connected/gi, "removed")));
  return { observations: joined, detached: observedSeparation || explicitRemoval || boundIsolation, manualEvidence };
}

export function mechanicalResistance(turns: readonly string[]) {
  if (!turns.length || turns.length > 8 || turns.join(" ").length > 1800 ||
      physicalActionSafety(turns)?.urgency === "IMMEDIATE") return;
  const clauses = turns.flatMap(workshopReport);
  const questionStart = clauses.findLastIndex(clause => clause.role !== "question") + 1;
  const question = clauses.slice(questionStart).map(clause => clause.text).join(" ");
  if (!/\b(?:locali[sz]\w*|what (?:does|do|finding)|(?:what|which) (?:physical |mechanical )?path|establish|prove|isolate|distinguish|rule out)\b/i.test(question) ||
      !/\b(?:motor|actuator|drive|mechanical|resistance|binding|load|fault|needs? to be matched)\b/i.test(question) ||
      /\b(?:safe|how (?:do|can|should)|bypass|repair procedure|part number)\b/i.test(question)) return;
  const evidence = clauses.slice(0, questionStart);
  if (evidence.some(clause => clause.role === "planned" || clause.role === "question" || clause.role === "unconfirmed")) return;
  const { observations, detached, manualEvidence } = projectMechanicalEvidence(evidence);
  const physicalStates = projectPhysicalContext(evidence.filter(clause => clause.role === "observation").map(clause => clause.text));
  const isolatedState = physicalStates.some(state => state.isolated);
  const loadedState = physicalStates.some(state => state.loaded);
  const detachedBench = /\b(?:bench|fixture|off[- ]vehicle test|shelf test)\b/i.test(observations) &&
    (detached || isolatedState ||
      /\b(?:without (?:the )?(?:installed|vehicle|operating) (?:loads?|calibration|conditions)|unloaded|removed from (?:the )?vehicle|pulled .{0,40} and checked|no [a-z-]+ mass attached|without [a-z-]+(?: [a-z-]+){0,2} or (?:its |the )?installed)\b/i.test(observations));
  const inService = loadedState || /\b(?:loaded[- ](?:operation|drive)|installed (?:loads?|[a-z-]+(?: and [a-z-]+)? engaged)|(?:in|on) (?:the )?vehicle|in service|installed conditions|original [a-z-]+(?: [a-z-]+){0,2} in place)\b/i.test(observations + " " + question);
  const benchMotion = evidence.some(clause => clause.role === "observation" &&
    /\b(?:moved|travelled|traveled|operated|ran|turned|rotated|motion was) (?:freely|through (?:its |the )?(?:full )?(?:travel|range|stroke))\b/i.test(clause.text) &&
    !/\b(?:not|never|would|could|expected|target)\b/i.test(clause.text));
  if (detachedBench && inService && benchMotion) return {
    title: "Free bench motion does not establish installed performance",
    detail: "Movement was observed in the unloaded bench setup. That does not rule out an actuator or system fault when installed under load or with different feedback, energized controls or calibration.",
    nextChecks: ["Match the installed load and calibration, where applicable, using the relevant procedure. Compare response at the affected travel position with guides or attachments in place and command and feedback recorded."],
  };
  const missingInstalledResponse = /\b(?:no (?:independent |actual )?(?:position|travel|movement|motion|load) (?:reading|observation|measurement|record)|(?:position|movement|travel|load) (?:was |is )?not (?:measured|recorded))\b/i.test(observations);
  if (detachedBench && inService && ((isolatedState && loadedState) || missingInstalledResponse)) return {
    title: "The detached setup does not establish the loaded response",
    detail: "A detached test does not reproduce the installed load or constraint. " +
      (missingInstalledResponse ? "The report lacks an observation of physical response tied to the installed operating condition. " :
        "The two setups do not establish a matched response at the installed load and constraint. ") +
      "The record does not isolate an actuator or mechanical fault.",
    nextChecks: ["Identify the installed load, travel position and guide or attachment state. Match them to the same command and independently documented movement or position before comparing the two setups."],
  };
  if (!manualEvidence.length || !detached ||
      !/\b(?:repeat\w*|reproduc\w*|each|again at|same (?:narrow )?(?:point|region|section|spot|position|range))\b/i.test(observations)) return;
  const manualReport = manualEvidence.join(". ");
  const readings = [...manualReport.matchAll(/(\d+(?:\.\d+)?)\s*n\s*[·⋅.]?\s*m\b/gi)];
  const measuredGradient = readings.some((reading, i) => i > 0 && Number(reading[1]) > 0 &&
      Number(reading[1]) !== Number(readings[i - 1][1]) &&
      /\b(?:most|rest|elsewhere)\b/i.test(manualReport.slice(readings[i - 1].index, reading.index)) &&
      /\b(?:point|region|section|spot|position|range)\b/i.test(manualReport.slice(reading.index, reading.index! + 60)));
  const manualRoles = bindPhysicalMeasurements(manualEvidence, "manual (?:input|effort|torque)|hand torque", "torque")
    .filter(reading => reading.kind === "OBSERVED" && reading.value > 0);
  const boundGradient = manualRoles.length === 2 && manualRoles[0].value !== manualRoles[1].value &&
    manualRoles[0].unit === manualRoles[1].unit &&
    manualRoles.some(reading => /\b(?:point|region|section|spot|position|end of travel)\b/i.test(reading.text)) &&
    manualRoles.some(reading => /\b(?:most|rest|elsewhere|outside)\b/i.test(reading.text));
  const reportedGradient = /\b(?:more|higher|greater|increased) (?:manual |hand )?(?:effort|force|torque|resistance)\b[^.;]{0,75}\b(?:point|region|section|spot|position|range|part of travel)\b[^.;]{0,30}\b(?:elsewhere|than (?:the )?(?:rest|other))\b/i.test(observations);
  const localizedFeel = manualEvidence.some(text =>
    /\b(?:(?:felt|experienced|required) (?:extra|greater|more|increased) resistance only (?:near|at|within|during)|(?:needed|required|took) (?:extra|greater|more|increased) hand (?:force|effort|torque) (?:near|at|within) (?:one|the|a) (?:(?:same|affected|specific) )?(?:end|point|region|part) (?:of|in) (?:the )?(?:[a-z-]+ ){0,2}(?:travel|stroke|range))\b/i.test(text) &&
    !/\b(?:did not|never|might|could|expected)\b/i.test(text));
  if (!measuredGradient && !boundGradient && !reportedGradient && !localizedFeel) return;
  return {
    title: "Resistance is localized to the tested mechanical path",
    detail: "Manual input repeatedly required different effort in a specific travel region with the powered drive disconnected. That localizes resistance to the tested mechanical path but does not identify the resisting part or prove a failure in the powered drive. A listed rating is not a measurement of delivered force or torque.",
    nextChecks: ["Compare the isolated travel profile at the affected and adjacent positions. If powered output is relevant, compare measured output at the same command and installed load against an applicable limit. A label alone supplies no such measurement."],
  };
}
