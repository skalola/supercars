import { compareInterventionConditions, interventionResult } from "./intervention-result";
import { timeSample, differentEvents, workshopComparisonPair } from "./workshop-comparison-pair";
import { engineeringObservations, type NumericObservation } from "./engineering-perception";
import { locatedWorkshopReport, workshopReport } from "./workshop-report";
import { requestedElectricalUnit, asksForDiagnosticInterpretation } from "./engineering-question";
import { calculateEngineering } from "./engineering-tools";
import { mechanic100Sources } from "./mechanic-100-sources";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";

// Label samples by the last observed change of test conditions. Intermediate
// narrative sentences need no numeric reading to mark the end of a sample.
const operatingChange = /\b(?:(?:mov(?:e|ed)|chang(?:e|ed)|open(?:ed)?|clos(?:e|ed)|rais(?:e|ed)|lower(?:ed)?|increas(?:e|ed)|decreas(?:e|ed)|adjust(?:ed)?|releas(?:e|ed))\s+(?:(?:the|its|our|my|test)\s+){0,2}(?:throttle|load|gear|pedal|speed|setpoint)|(?:throttle|load|gear|speed|setpoint)\s+(?:changed|increased|decreased|rose|fell)|(?:much|some time|moments?|seconds?|minutes?|hours?) later|(?:on|during|in) (?:a different|another|the next) (?:run|pass|cycle|shift|frame))\b/g;
function latestOperatingChange(turns: readonly string[], reading: NumericObservation) {
  for (let turn = reading.turn; turn >= 0; turn--) {
    const limit = turn === reading.turn ? reading.start : turns[turn].length;
    const segments = locatedWorkshopReport(turns[turn]);
    for (const segment of segments.reverse()) {
      if (segment.start >= limit || segment.role !== "observation") continue;
      const before = segment.text.slice(0, limit - segment.start);
      for (const match of [...before.matchAll(operatingChange)].reverse()) {
        const prefix = before.slice(0, match.index).split(/[,;]|\b(?:but|then)\b/).at(-1) ?? "";
        if (/\b(?:not|never|didn't|hadn't|wasn't|without|might|would|could|planned to|supposed to)\b/.test(prefix)) continue;
        return turn + ":" + (segment.start + match.index);
      }
    }
  }
}
// Keep labels on their own observation. A number in a later question is never a measured speed.
export function measurementSample(turns: readonly string[], reading: NumericObservation) {
  const text = turns[reading.turn];
  const boundary = /[;!?\n]|\.(?!\d)|\s+(?:and|but)\s+(?=(?:today|yesterday|(?:the |i |we )?(?:input|output|bank|recorded|measured)|[+-]?\d))/gi;
  const breaks = [...text.matchAll(boundary)];
  const prior = breaks.filter(m => m.index! < reading.start).at(-1);
  const start = prior ? prior.index! + prior[0].length : 0;
  const end = breaks.find(m => m.index! >= reading.end)?.index ?? text.length;
  const clause = text.slice(start, end).toLowerCase();
  const explicit = (pattern: RegExp) => {
    const values = [...new Set(clause.match(pattern) ?? [])];
    return values.length === 1 ? values[0] : undefined;
  };
  return {
    turn: reading.turn,
    clauseStart: start,
    operatingChange: latestOperatingChange(turns, reading),
    // A bare numbered label identifies a test site without establishing its component type.
    numberedSite: explicit(/#\s*\d+\b/g)?.replace(/\s+/g, ""),
    temperatureState: explicit(/\b(?:cold|cool|warm|hot|heated)\b/g),
    // Conditions label this observation only. Compare speed settings with settings
    // and numerical operating speeds with speeds, never with shaft operands.
    speedSetting: explicit(/\b(?:at|on|in) (?:the )?(?:low|medium|high)[ -]speed\b/g)
      ?.match(/(?:low|medium|high)/)?.[0],
    operatingRpm: reading.unit === "rpm" ? undefined : explicit(/\bat \d+(?:\.\d+)?\s*rpm\b/g)?.match(/\d+(?:\.\d+)?/)?.[0],
    ...timeSample(clause),
    bank: explicit(/\bbank [12]\b/g),
    shaft: explicit(/\b(?:input|turbine|output)\b/g),
  };
}

export function separateSamples(a: ReturnType<typeof measurementSample>, b: ReturnType<typeof measurementSample>) {
  if (a.operatingChange !== b.operatingChange) return true;
  if (a.temperatureState && b.temperatureState && a.temperatureState !== b.temperatureState) return true;
  if (a.speedSetting && b.speedSetting && a.speedSetting !== b.speedSetting) return true;
  if (a.operatingRpm && b.operatingRpm && Number(a.operatingRpm) !== Number(b.operatingRpm)) return true;
  if (a.turn === b.turn && a.clauseStart === b.clauseStart) return false;
  const aFirst = a.turn !== b.turn ? a.turn < b.turn : a.clauseStart < b.clauseStart;
  return aFirst ? differentEvents(a, b) : differentEvents(b, a);
}

export function shaftPairingConfirmed(turns: readonly string[], first: NumericObservation, second: NumericObservation) {
  // Scope pairing evidence to the sentences containing these two readings.
  // A proposed recheck or a different pair in the conversation cannot supply it.
  const pairing = /\b(?:simultaneous(?:ly)?|(?:same|one|single) (?:(?:captured |scan )?frame|(?:steady )?sample|snapshot|instant|operating point|steady hold)|(?:captured|logged|recorded|measured) (?:them |both )?together|at the same time)\b/;
  // A scan list qualifies only the readings inside it. Do not borrow a shaft
  // from a different list or from a previously reported operating point.
  if (first.turn !== second.turn) return false;
  let paired = false;
  for (const span of locatedWorkshopReport(turns[first.turn])) {
    if (span.role !== "observation") continue;
    const marker = pairing.exec(span.text);
    if (!marker) continue;
    const contains = (r: NumericObservation) => r.start >= span.start && r.end <= span.end;
    const declaresBoth = /\bboth (?:shaft )?(?:speeds|readings|measurements)\b/.test(span.text);
    if (!(contains(first) && contains(second)) && !declaresBoth) continue;
    if (/\b(?:not|never|weren't|wasn't|without)\b[^,;]*$/.test(span.text.slice(0, marker.index))) return false;
    paired = true;
  }
  return paired;
}

export function unmatchedShaftRatio(report: string, question: string) {
  const asksShaftRatio = /\b(?:(?:gear|speed|shaft|transmission|input[- ]to[- ]output) ratio|(?:the|this|that|measured) ratio)\b/i.test(question);
  const asksSlip = /\b(?:slip|slips|slipped|slipping|slippage)\b/i.test(question) && asksForDiagnosticInterpretation(question);
  if ((!asksShaftRatio && !asksSlip) || !/\b(?:input|turbine)\b/i.test(report) || !/\boutput\b/i.test(report)) return;
  if (workshopReport(report).some(s => s.role !== "observation" || /\b(?:not|never|didn't|expected|simulated)\b/.test(s.text))) return;
  const turns = [report];
  const speeds = engineeringObservations(turns).filter(q => q.unit === "rpm");
  if (speeds.length !== 2) return;
  const [a, b] = speeds.map(q => measurementSample(turns, q));
  if (!a.shaft || !b.shaft || (a.shaft === "output") === (b.shaft === "output")) return;
  if (separateSamples(a, b)) return shaftRecheck(asksSlip);
  if (!shaftPairingConfirmed(turns, speeds[0], speeds[1])) {
    return {
      title: "Confirm whether these speeds were measured together",
      detail: "An input-to-output ratio requires simultaneous shaft speeds.",
      question: "Were both readings captured in the same scan frame at the operating point of interest?",
      urgency: "UNDETERMINED" as const, sources: [],
    };
  }
}

function shaftRecheck(asksSlip: boolean) {
  const evidence = transmissionServiceEvidence.shaftRatio;
  return {
    title: asksSlip ? "These readings cannot establish transmission slip" : "The two readings cannot establish a measured gear ratio",
    detail: "The input and output speeds were recorded under different conditions. Capture both shaft speeds simultaneously in the same scan frame with the gear and load stable, then compare the measured input-to-output ratio with the expected ratio for that gear.",
    testComparisonStatus: "INCOMPARABLE" as const, urgency: "UNDETERMINED" as const,
    sources: [{ label: "GM transmission speed signal reference", href: evidence.source.url }],
  };
}

function differentTrimBanks(first: string, second: string) {
  const source = mechanic100Sources.fordIdleTrim;
  return { title: "Compare fuel correction on one bank",
    detail: `The readings came from ${first} and ${second}. Changing banks and engine speed together prevents attributing the difference to an intake leak. Record the same trim metric on one bank at idle and at steady raised RPM under comparable warm closed-loop conditions.`,
    testComparisonStatus: "INCOMPARABLE" as const, urgency: "UNDETERMINED" as const,
    sources: [{ label: source.title, href: source.href }] };
}

export function unmatchedOperatingPoint(report: string, question: string) {
  const substituted = /\b(?:exchanged|swapped|interchanged)\b/i.test(report);
  const jointChange = /(?:^|[.;]\s*|\bboth\s+)(?:both )?(?:its |the )?([a-z][a-z-]*(?: [a-z][a-z-]*){0,2}?) and (?:its |the )?([a-z][a-z-]*(?: [a-z][a-z-]*){0,2}?) were (?:moved|exchanged|swapped|interchanged) together\b/i.exec(report);
  if (jointChange && jointChange[1].toLowerCase() !== jointChange[2].toLowerCase() &&
      /\b(?:which|isolate|distinguish)\b/i.test(question) &&
      !/\b(?:separately|individually|then|later|without|never|not|didn't|didn’t|no longer)\b/i.test(report) &&
      workshopReport(report).every(statement => statement.role === "observation")) {
    const afterMove = report.slice(jointChange.index + jointChange[0].length);
    const outcome = /\b(?:symptom|noise|vibration|misfire|fault|problem|rattle|knock)\s+(?:followed (?:them|both|the pair)|(?:moved|followed|shifted) to (?:(?:the )?(?:other|opposite)|(?:cylinder )?#?\d+))\b/i;
    if (outcome.test(afterMove)) {
      const changed = jointChange.slice(1, 3);
      const attribution = interventionResult(["original", "other"], changed, {location:"other", changed:true});
      if (attribution === "multiple-changes") return { topic:"MEASUREMENT" as const, urgency:"UNDETERMINED" as const,
        testComparisonStatus:"INCOMPARABLE" as const,
        title:"The exchange does not isolate an individual component",
        detail:`The symptom followed the ${changed[0]} and ${changed[1]} together. Neither item is isolated. Have the shop vary one item at a time using an approved test under comparable conditions, and record whether the symptom follows it.`, sources:[] };
    }
  }

  // Two services preceding a single observed improvement provide one joint
  // outcome. An intermediate retest would be different evidence.
  if (/\b(?:which (?:change|service|repair|adjustment|one)|credit|attribute)\b/i.test(question) &&
      !/\b(?:before|between|separately|individually|first|retested|never|not|didn't|only)\b/i.test(report)) {
    const statements = workshopReport(report);
    let actions: string[] = [];
    if (statements.length === 2 && statements.every(row => row.role === "observation")
        && /^(?:the |a )?(?:lean code|fault code|code|symptom|misfire|noise|rattle|vibration) (?:vanished|disappeared|stopped|went away)$/.test(statements[1].text)) {
      const paired = /^both (?:the )?([a-z-]+(?: [a-z-]+){0,2}) and (?:the )?([a-z-]+(?: [a-z-]+){0,2}) were (?:changed|replaced|repaired|adjusted) together$/.exec(statements[0].text);
      if (paired) actions = paired.slice(1);
    } else if (statements.length === 1 && statements[0].role === "observation") {
      const changed = /\b(?:vibration|noise|symptom|rattle|misfire|knock) (?:disappeared|stopped|improved|went away) after (.+?) and (.+?) (?:during|at|on|in) (?:the same|one) (?:visit|appointment|session)$/.exec(statements[0].text);
      const completedService = /^(?:the |a |an )?[a-z-]+(?: [a-z-]+){0,3} (?:was|were) (?:balanced|adjusted|aligned|replaced|cleaned|repaired|performed|done)$/;
      if (changed && changed.slice(1).every(action => completedService.test(action))) actions = changed.slice(1);
    }
    if (actions.length === 2 && actions[0] !== actions[1] &&
        interventionResult(["vehicle"], actions, {location:"vehicle", changed:true}) === "multiple-changes") {
        return {topic:"MEASUREMENT" as const, urgency:"UNDETERMINED" as const, testComparisonStatus:"INCOMPARABLE" as const,
          title:"The visit does not isolate which service helped",
          detail:"Both services were completed before the improvement was observed. Either change, or their combined effect, could explain it. An observation under comparable conditions after the first change and before the second would help distinguish them.",
          sources:[], ...(statements.length === 2 ? {informationalObjective:true as const} : {})};
    }
  }

  // Bind the observed operating state to the measurement assertion, independently
  // of the state mentioned by a later symptom or by the question.
  const statePattern = /\b(?:idle|acceleration|loaded upshift|full load|cranking|cruise)\b/gi;
  const measuredClauses = report.split(/[.!?;]/).filter(clause =>
    /\b(?:pressure|flow|voltage|current|gauge)\b/i.test(clause) &&
    /\b(?:agrees?|met|meets|matched|recorded|measured|reads?)\b/i.test(clause) &&
    !/\b(?:if|would|could|never|not|unmeasured|hypothetical)\b/i.test(clause));
  const observedStates = [...new Set(measuredClauses.flatMap(clause => clause.toLowerCase().match(statePattern) ?? []))];
  const requestedStates = [...new Set(question.toLowerCase().match(statePattern) ?? [])];
  if (observedStates.length === 1 && requestedStates.length === 1 && /\b(?:infer|established|establish|confirm|adequate|prove)\b/i.test(question) &&
    compareInterventionConditions({baseline:{operatingPoint:requestedStates[0]}, retest:{operatingPoint:observedStates[0]}}) === "incomparable") {
    return { topic:"MEASUREMENT" as const, urgency:"UNDETERMINED" as const, testComparisonStatus:"INCOMPARABLE" as const,
      title:"The measurement describes a different operating condition",
      detail:`The reported check was at ${observedStates[0]}. Obtain the corresponding measurement during ${requestedStates[0]} using the applicable service procedure and compare it with the target for that operating condition.`, sources:[] };
  }
  const retestConditions = /\b(?:retest|repeat test) (?:was |occurred |took place )?(?:at |under |during )?(idle|load|light load|full load|cold start|hot run) instead of (?:the )?(load|idle|light load|full load|cold start|hot run)\b/i.exec(report.toLowerCase());
  if (substituted && retestConditions && compareInterventionConditions({ baseline: { operatingPoint: retestConditions[2] }, retest: { operatingPoint: retestConditions[1] } }) === "incomparable" && /\b(?:clear|rule out|prove|isolate|conclude|exonerate)\b/i.test(question)) {
    return { topic: "MEASUREMENT" as const, title: "The retest did not reproduce the original operating conditions",
      detail: "This exchange cannot establish whether the component caused the symptom. Have the shop reproduce the original operating load safely and record whether the symptom stays at its original location or follows the exchanged component.",
      urgency: "UNDETERMINED" as const, testComparisonStatus: "INCOMPARABLE" as const, sources: [] };
  }
  const pair = workshopComparisonPair(report + ". " + question);
  // The pairing is an observation about the supplied measurements. Only the
  // published, channel-authorized passage can attach its citation to this answer.
  if (pair?.subject === "principle:shaft-speed-comparison")
    return { ...shaftRecheck(/slip/i.test(question)), topic: "MEASUREMENT" as const, sources: [] };
  if (pair?.subject === "principle:fuel-correction-comparison")
    return { ...differentTrimBanks(pair.initial, pair.retest), topic: "MEASUREMENT" as const, sources: [] };
  if (pair?.subject === "principle:dry-wet-comparison") {
    return { title: "The compression readings came from different cylinders", topic: "MEASUREMENT" as const,
      detail: `The dry check was on cylinder ${pair.initial} and the wet check was on cylinder ${pair.retest}. Compare dry and wet readings on the same cylinder at comparable cranking speed before attributing a change to ring sealing.`,
      urgency: "UNDETERMINED" as const, testComparisonStatus: "INCOMPARABLE" as const,
      sources: [] };
  }
  const ratio = unmatchedShaftRatio(report, question);
  if (ratio) return ratio;
  const power = requestedElectricalUnit(question) === "W"
    || /^can (?:i|we) use (?:these|those|the) (?:readings|measurements) to (?:calculate|find|get|determine) (?:the )?(?:electrical )?power\?$/i.test(question);
  const trim = (asksForDiagnosticInterpretation(question) || /^do (?:these|those) (?:readings )?confirm (?:a |an )?(?:vacuum|intake) leak\?$/i.test(question)) && /\b(?:fuel (?:trim|correction)|(?:total|combined) trim)\b/i.test(report);
  if (!power && !trim) return;
  if (workshopReport(report).some(s => s.role !== "observation" || /\b(?:not|never|didn't|expected|simulated)\b/.test(s.text))) return;
  const turns = [report];
  const readings = engineeringObservations(turns).filter(q => power
    ? calculateEngineering("convert", [q], "V").ok || calculateEngineering("convert", [q], "A").ok
    : q.unit === "%");
  if (trim && !readings.length) {
    const entries = workshopReport(report).map(s =>
      /^at (idle|\d+(?:\.\d+)? rpm) (?:we|i) (?:recorded|logged|measured) (?:the )?fuel trim (?:for|on) bank ([12])$/.exec(s.text));
    if (entries.length === 2 && entries[0] && entries[1] && entries[0][2] !== entries[1][2]
      && entries.some(e => e?.[1] === "idle") && entries.some(e => e?.[1].endsWith("rpm"))) {
      return differentTrimBanks("bank " + entries[0][2], "bank " + entries[1][2]);
    }
  }
  if (readings.length !== 2) return;
  const [a, b] = readings.map(q => measurementSample(turns, q));
  const status = { testComparisonStatus: "INCOMPARABLE" as const, urgency: "UNDETERMINED" as const };
  if (power && separateSamples(a, b) && (calculateEngineering("power", readings).ok || calculateEngineering("power", [...readings].reverse()).ok)) {
    return { ...status, title: "Power requires voltage and current at the same operating point",
      detail: "The load voltage and current came from different test conditions. Capture the voltage across the load and current through it together at the operating point of interest. Multiplying those paired readings gives DC power in watts.", sources: [] };
  }
  if (trim && a.bank && b.bank && a.bank !== b.bank && /\bidle\b/i.test(report) && /\brpm\b/i.test(report)) {
    return differentTrimBanks(a.bank, b.bank);
  }
}
