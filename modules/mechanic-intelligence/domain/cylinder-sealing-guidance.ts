import { workshopObservations } from "./workshop-observations";
import { cylinderLeakFindings } from "./cylinder-leak-findings";
import { workshopReport } from "./workshop-report";
import type { ConsumerGuidance } from "./consumer-guidance";
import { cylinderSealingEvidence as evidence } from "./cylinder-sealing-evidence";
import { measurementRevision } from "./measurement-report";

const leakage = /\b(?:leak[- ]?down|cylinder leakage)\b/;
const otherCircuit = /\b(?:fuel (?:rail|pressure|injector)|boost|evap|cooling system pressure test|air conditioning|transmission)\b/;
const compressionTdc = /\b(?:compression (?:stroke )?(?:tdc|top dead cent(?:er|re))|(?:tdc|top dead cent(?:er|re)) (?:on |of |at )?(?:the )?compression(?: stroke)?)\b/;
const wrongSetup = /\b(?:exhaust (?:tdc|stroke)|valve overlap|off tdc|moved off|rotated off|(?:missed|past|before) tdc|(?:intake|exhaust) valve (?:was |is )?open)\b/;
const uncertain = /\b(?:no|not|never|without|unsure|unknown|uncertain|maybe|might|whether|possibly|what if|could|would|wasn't|weren't|unverified|unconfirmed|didn't|did not|couldn't|can't|cannot|if|or)\b/;
const sameTest = /\b(?:same (?:test|cylinder|setup)|that test)\b/;
const matchedConditions = /\b(?:same|matched|identical|consistent) (?:cranking speed|conditions|setup)\b/;
const unitPattern = /\b(psi|kpa|bar|mpa)\b/g;
const unitLabel: Record<string, string> = { psi: "psi", bar: "bar", kpa: "kPa", mpa: "MPa" };

function guidance(source: (typeof evidence)[keyof typeof evidence], title: string, detail: string, question?: string): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title, detail, question, sources: [{ label: source.source.publisher + " cylinder test reference", href: source.source.url }] };
}

const cylinderId = /\bcyl(?:inder)?\s*#?\s*(\d+)\b/g;

function observations(text: string) {
  return text.split(/(?<!\d)\.|\.(?!\d)|[;!,\n]|\bbut\b/)
    .filter(clause => !clause.includes("?") && !uncertain.test(clause));
}

function leakageComparison(text: string, reported: string[]) {
  const percent = String.raw`(\d+(?:\.\d+)?)\s*%`;
  const measured = new RegExp(String.raw`\b(?:measured leakage|leakage (?:was|measured)|tester (?:read|showed)|gauge (?:read|showed))[: ]+${percent}`, "g");
  const maximum = new RegExp(String.raw`\b(?:maximum|limit) for (?:this|the same) (?:test|setup|engine and tester)(?: is| was)?[: ]+${percent}`, "g");
  const confirmed = reported.join(" ");
  const readings = [...confirmed.matchAll(measured)];
  const limits = [...confirmed.matchAll(maximum)];
  if (readings.length !== 1 || limits.length !== 1 || (text.match(/%/g) ?? []).length !== 2) return undefined;
  const value = Number(readings[0][1]), limit = Number(limits[0][1]);
  if (value > 100 || limit > 100) return undefined;
  return { within: value <= limit, detail: value > limit
    ? `Measured leakage is ${Number((value - limit).toFixed(5))} percentage points above the supplied maximum of ${limit}%.`
    : `Measured leakage of ${value}% is within the supplied maximum of ${limit}%.` };
}

export function crankingLeakLocalization(inquiry: string): ConsumerGuidance | undefined {
  const statements = workshopReport(inquiry);
  const reports = statements.filter(s => s.role === "observation").map(s => s.text);
  const questions = statements.filter(s => s.role === "question").map(s => s.text).join(" ");
  if (!/\b(?:locali[sz]e|locate|where|which path)\b/.test(questions) ||
      !/\b(?:leak(?:age)?|escaped?|escaping|loss)\b/.test(questions) ||
      otherCircuit.test(inquiry.toLowerCase()) || reports.some(text => leakage.test(text)) ||
      cylinderLeakFindings(inquiry.toLowerCase()).length) return;
  const pressureReport = reports.some(text => !uncertain.test(text) && /\bcylinders?\b/.test(text) &&
    /\b(?:compression|cranking)\b/.test(text) && /(?:\d\s*(?:psi|kpa|mpa|bar)\b|\blow (?:cranking )?compression\b)/.test(text));
  if (!pressureReport) return;
  const adjacent = reports.some(text => /\b(?:adjacent|neighbou?ring) cylinders\b/.test(text));
  const detail = "Cranking pressure alone cannot identify an escape path. Compare the readings with the engine specification under matched test conditions. Have the shop perform a cylinder leak-down test on each affected cylinder at compression top dead center with both valves closed, and trace escaping air at the intake, exhaust or crankcase."
    + (adjacent ? " Check for air entering the neighboring cylinder as well; similar pressures alone do not confirm a head-gasket leak." : "");
  return {...guidance(evidence.path, "Localize the loss with a cylinder leak-down test", detail), informationalObjective:true};
}

function unperformedLeakageTest(text: string) {
  const negative = /\b(?:no (?:cylinder )?(?:leak[- ]?down|leakage) test (?:has been|was) (?:done|performed)|(?:have not|haven't|did not|didn't|never) (?:yet )?(?:perform(?:ed)?|run|ran|done|do) (?:a |the )?(?:cylinder )?(?:leak[- ]?down|leakage) test)\b/;
  if (!negative.test(text) || /\b(?:another|other|different) (?:car|vehicle|engine|cylinder)\b/.test(text)) return;
  const parts = workshopReport(text);
  const reports = parts.filter(part => part.role === "observation");
  if (!reports.some(p => negative.test(p.text)) || !reports.some(p => !uncertain.test(p.text)
    && /\blow (?:cranking )?compression\b|\bcompression gauge (?:reads|read) low\b/.test(p.text))) return;
  if (!parts.some(p => p.role === "question" && /\b(?:rings?|valves?|leak path)\b/.test(p.text)) || cylinderLeakFindings(text).length) return;
  return guidance(evidence.path, "Low compression does not locate the leak",
    "Verify the cranking test under the prescribed conditions. The leakage test has not been performed. Have the shop compare cylinder leakage at compression top dead center with both valves closed, and locate escaping air at the intake, exhaust or crankcase before attributing the loss to a valve or rings.");
}

function leakDown(text: string) {
  const reported = observations(text);
  const position = workshopReport(text).some(s => s.role === "observation" && !uncertain.test(s.text) && compressionTdc.test(s.text));
  if (!position || wrongSetup.test(text) || /\b(?:not|never|unsure|uncertain)\b.{0,20}\b(?:tdc|top dead cent(?:er|re))\b/.test(text))
    return guidance(evidence.static, "Confirm the leak-down test position", "An open valve or a piston that moved during the test can produce a misleading escape path.",
      "Was the piston at top dead center on the compression stroke with both valves closed, and what leakage reference applies to this tester and engine?");

  const findings = cylinderLeakFindings(text);
  const paths = [...new Set(findings.filter(f => f.present).map(f => f.path))];
  const absent = new Set(findings.filter(f => !f.present).map(f => f.path));
  if (paths.some(path => absent.has(path))) return guidance(evidence.path, "Confirm the conflicting outlet observations",
    "The same outlet was reported both quiet and leaking.", "Which outlet actually passed air during this cylinder's test?");
  const asksForPath = workshopReport(text).some(s => s.role === "question" && /\b(?:path|seal(?:ing)?|valve|leak(?:ing)?|outlet|investigate|suspect|point to)\b/.test(s.text)
    && !/\b(?:limit|percent|how much|replace|safe|severity|acceptable)\b/.test(s.text));
  const comparison = leakageComparison(text, reported);
  const numeric = comparison ? comparison.detail + " " : "";
  if (paths.length === 1) return guidance(evidence.path, comparison?.within ? "Leakage meets the supplied limit" : "Check " + paths[0].label, numeric + paths[0].interpretation,
    asksForPath ? undefined : comparison ? "Was the outlet repeatable under the specified test conditions?" : "How does the measured leakage compare with the applicable limit or the other cylinders on the same tester?");
  if (paths.length > 1) return guidance(evidence.path, "More than one leakage path was reported",
    numeric + "The reported outlets point toward " + paths.map(path => path.label).join(" and ") + ". Verify the test position and each outlet separately before choosing a repair.");
  if (!paths.length && absent.size) return guidance(evidence.path, "Locate a positive leak-down finding",
    "A quiet outlet alone does not identify the leakage path.", "At which other outlet, if any, was escaping air or bubbling actually observed?");
  const lowCompression = reported.some(clause => /\blow (?:cranking )?compression\b/.test(clause));
  const withinLeakageLimit = comparison?.within ?? reported.some(clause => /\b(?:leak[- ]?down|leakage) (?:was |is )?(?:within (?:the )?(?:limit|specification)|normal|acceptable)\b/.test(clause));
  if (lowCompression && withinLeakageLimit)
    return { ...guidance(evidence.static, "Check cylinder filling and valve motion", numeric + evidence.static.relationship),
      question: "Did the shop find reduced valve lift on one cylinder, or did the intake valve timing differ from the crankshaft reference?" };
  return guidance(evidence.static, "Localize the cylinder leakage", comparison?.detail ?? "Use the limit for this tester and engine, or compare cylinders under the same conditions. A percentage alone does not identify a leaking part.",
    "Where did the air escape during this test?");
}

function wetRetest(text: string): ConsumerGuidance | undefined {
  if (!/\bdry\b/.test(text) || !/\bwet\b/.test(text)) return undefined;
  const pairs = [...text.matchAll(/\b(dry|wet)(?: (?:compression|retest|reading))?\s*(?:[:=]|was|read)?\s*(\d+(?:\.\d+)?)\s*(psi|kpa|mpa|bar)\b/g)];
  const cylinders = new Set([...text.matchAll(cylinderId)].map(hit => hit[1]));
  if (pairs.length !== 2 || new Set(pairs.map(hit => hit[1])).size !== 2 || pairs[0][3] !== pairs[1][3]
    || (cylinders.size !== 1 && !/\bsame cylinder\b/.test(text)) || cylinders.size > 1
    || !observations(text).some(clause => matchedConditions.test(clause))
    || /\b(?:not|different|expected|instead|if|maybe)\b/.test(text))
    return guidance(evidence.cranking, "Match the dry and wet readings", evidence.cranking.relationship,
      "What did the same cylinder read dry and wet, using the prescribed procedure, matching units and cranking speed?");
  const dry = Number(pairs.find(hit => hit[1] === "dry")![2]);
  const wet = Number(pairs.find(hit => hit[1] === "wet")![2]);
  const difference = Number((wet - dry).toFixed(5));
  if (!Number.isFinite(difference)) return undefined;
  const detail = difference > 0
    ? "A repeatable rise beyond the test’s normal variation can point toward ring or bore sealing. A localized leakage test can check that explanation."
    : "The wet reading did not rise. Check valve and head sealing with a localized leakage test before choosing a repair.";
  return guidance(evidence.cranking, difference === 0 ? "Dry and wet compression are equal"
    : `Wet compression is ${Math.abs(difference)} ${unitLabel[pairs[0][3]]} ${difference > 0 ? "higher" : "lower"}`, detail);
}

const numberList = String.raw`\d+(?:\.\d+)?(?:\s*(?:,\s*(?:and\s+)?|/\s*|and\s+)\d+(?:\.\d+)?){1,15}`;
const pressure = "(?:psi|kpa|mpa|bar)";
const label = String.raw`cyl(?:inder)?\s*#?\s*\d+\s*(?:[:=]|was|read|reads|at)\s*\d+(?:\.\d+)?\s*${pressure}`;
const missingLabels = /\b(?:no cylinder labels|unlabeled|unlabelled)\b/;
const inCylinderOrder = /\b(?:in )?cylinder (?:number )?order\b/;
const pressureList = new RegExp(String.raw`^${numberList}\s*${pressure}$`);
const measured = new RegExp(String.raw`^(?:(?:in )?cylinder (?:number )?order[:,] )?(?:${numberList}\s*${pressure}|${label}(?:(?:, (?:and )?| and |; )${label}){1,15})$`);

function crankingReadings(text: string, cylinderOrder?: number[]): ConsumerGuidance | undefined {
  const list = new RegExp(String.raw`(?:^|[\s:])(${numberList})\s*(${pressure})\b`, "g");
  const lists = [...text.matchAll(list)];
  const labels = [...text.matchAll(/\bcyl(?:inder)?\s*#?\s*(\d+)\s*(?:[:=]|was|read|reads|at)\s*(\d+(?:\.\d+)?)\s*(psi|kpa|mpa|bar)\b/g)];
  if (!lists.length && labels.length < 2) return undefined;
  if (missingLabels.test(text) && (labels.length || inCylinderOrder.test(text))) {
    return guidance(evidence.cranking, "Confirm the cylinder labels", "The sheet is described as unlabeled, but the report also assigns cylinder identities.",
      "Which cylinder, if known, belongs to each pressure reading in sheet order?");
  }
  const matched = observations(text).some(clause => matchedConditions.test(clause));
  const allUnits = [...text.matchAll(unitPattern)].map(hit => hit[1]);
  const comparison = guidance(evidence.cranking, "Confirm comparable cylinder readings", evidence.cranking.relationship,
    "What did each labeled cylinder measure with the same gauge, cranking speed and test setup?");
  if (!matched || /\b(?:possibly|maybe|might|uncertain|unsure|unknown)\b/.test(text) || /\b(?:firing order|different|unequal|slowing|not|wet|retest|expected|hypothetical|instead|if)\b/.test(text)
    || new Set(allUnits).size !== 1 || (lists.length && labels.length)) return comparison;

  let values: number[];
  let positions: number[];
  if (labels.length) {
    positions = labels.map(hit => Number(hit[1]));
    if (new Set(positions).size !== labels.length || allUnits.length !== labels.length || positions.some(id => !Number.isSafeInteger(id) || id < 1)
      || [...text.matchAll(cylinderId)].length !== labels.length) return comparison;
    values = labels.map(hit => Number(hit[2]));
  } else {
    if (lists.length !== 1 || allUnits.length !== 1 || /\d\s*[,/]\s*$/.test(text.slice(0, lists[0].index))
      || /(?:^|[\s,:/])-\s*\d/.test(text)) return comparison;
    values = lists[0][1].match(/\d+(?:\.\d+)?/g)!.map(Number);
    if (cylinderOrder && (cylinderOrder.length !== values.length || new Set(cylinderOrder).size !== values.length
      || cylinderOrder.some(id => !Number.isSafeInteger(id) || id < 1))) return comparison;
    positions = cylinderOrder ?? values.map((_, i) => i + 1);
  }
  if (!values.every(Number.isFinite)) return comparison;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const ids = positions.filter((_, i) => values[i] === low);
  const unit = unitLabel[allUnits[0]];
  const ordered = Boolean(cylinderOrder) || labels.length > 0 || inCylinderOrder.test(text);
  const name = ordered ? "Cylinder" : "Reading";
  const title = high === low ? "All reported cylinder pressures are equal" : name + (ids.length > 1 ? "s " : " ") + ids.join(" and ") + (ids.length > 1 ? " are lowest" : " is lowest");
  return guidance(evidence.cranking, title,
    `The readings span ${low} to ${high} ${unit}, a spread of ${Number((high - low).toFixed(5))} ${unit}. ` +
    (ordered ? "Compare the minimum and spread with the engine’s service limits." : "Match each position on the sheet to its cylinder and check the engine’s minimum pressure and permitted spread."));
}

const relativeReport = /^(?:(?:during|in|on) (?:a|the|my) )?relative compression(?: comparison| test| trace| waveform)?[:,]? (.+)$/;
const evenPeaks = /^(?:(?:all (?:the )?cylinders (?:give|gave|show|showed|have|had)|(?:showed|shows|had|has)) (?:similar|even|uniform|equal) peaks|(?:all |the )?peaks (?:are|were|look|looked) (?:similar|even|uniform|equal))$/;
const weakPeak = /^(?:(?:showed|shows|had|has) one (?:repeatably|repeatedly|consistently) (?:weak|lower) peak|one peak (?:is|was) (?:repeatably|repeatedly|consistently) (?:weak|lower))$/;
const compressionQuestion = /^(?:can (?:we|i) tell which cylinder is (?:low|lowest)|what (?:does (?:this|that) (?:show|mean)|result has the test established|do these readings (?:show|mean)|can (?:we|i) conclude)|which (?:cylinder|reading) (?:warrants confirmation first|is lowest|should (?:we|i) (?:confirm|check) first))\?$/;
const sheetPrefix = /^(?:(?:a|the|my|our) )?(?:cranking )?compression(?: sheet| readings| test| check)?(?: lists| shows| reads| were| are)?[:,]? /;
const recordedSheet = /^(?:i|we|(?:the|my|our) shop) (?:wrote|recorded|listed) (.+?) on (?:a|the|my|our) (?:cranking )?compression sheet(?=\. |$)/;
const comparableSetup = /^(?:(?:under|with) (?:the )?)?(?:same|matched|identical|consistent) (?:test conditions|conditions|setup|cranking speed)$/;

function pressureSheet(report: string) {
  const written = recordedSheet.exec(report);
  if (!written && !sheetPrefix.test(report)) return;
  const body = written ? written[1] + report.slice(written[0].length) : report.replace(sheetPrefix, "");
  // Separators inside a pressure list belong to the readings, including decimal points.
  const clauses = body.split(/\. | under | with /);
  let values: string | undefined;
  let comparable = false;
  let unlabeled = false;
  for (const clause of clauses) {
    if (measured.test(clause)) {
      if (values) return;
      values = clause;
      continue;
    }
    for (const qualifier of clause.split(", ")) {
      if (comparableSetup.test(qualifier)) comparable = true;
      else if (/^(?:no cylinder labels|unlabeled|unlabelled)$/.test(qualifier)) unlabeled = true;
      else return;
    }
  }
  if (values) return { values, comparable, unlabeled };
}

const sheetOrder = /^(?:the |my )?sheet lists cylinders (\d+(?:(?:, (?:and )?| and )\d+)+) in that order[.!]?$/i;

export function isCylinderOrderReport(message: string) {
  return sheetOrder.test(message.trim());
}

export function compressionInquiry(report: string, question: string, followUp?: string) {
  const comparesCylinderWaveforms = /\bcylinders?\b/.test(report) && /\bcranking (?:current |speed )?(?:waveforms?|traces?|peaks?)\b/.test(report);
  if (comparesCylinderWaveforms && !/\b(?:transducer|pressure trace|calibrated pressure)\b/.test(report) && /\b(?:no |without (?:a |an )?)(?:absolute )?pressure gauge reading\b|\bno (?:absolute |measured )?pressure reading\b/.test(report) &&
      /\b(?:psi|kpa|bar|absolute pressure)\b/.test(question)) {
    return guidance(evidence.relative, "Absolute cylinder pressure is unmeasured", evidence.relative.relationship);
  }
  if (!compressionQuestion.test(question)) return;
  const relative = relativeReport.exec(report);
  if (relative) {
    if (followUp || !question.startsWith("what ")) return;
    const observation = relative[1];
    if (evenPeaks.test(observation)) return guidance(evidence.relative, "Relative uniformity under these test conditions", evidence.relative.relationship);
    if (weakPeak.test(observation)) return guidance(evidence.relative, "Uneven relative cranking effort",
      "A reproducibly lower peak warrants cylinder identification and confirmation. " + evidence.relative.relationship);
    return;
  }
  const sheet = pressureSheet(report);
  if (!sheet) return;
  const measurements = [sheet.values, sheet.comparable && "same conditions", sheet.unlabeled && "no cylinder labels"].filter(Boolean).join(". ");
  if (!followUp) return crankingReadings(measurements);
  const update = followUp.trim().toLowerCase().replace(/[.!]$/, "");
  if (!sheet.comparable && /^(?:all (?:readings|cylinders) were (?:measured|tested) )?(?:under|with) (?:the )?(?:same|matched|identical) (?:conditions|setup)$/.test(update)) {
    return crankingReadings(measurements + ". same conditions");
  }
  if (!sheet.comparable) return;
  const order = sheetOrder.exec(update);
  if (!order) return;
  const confirmed = order[1].match(/\d+/g)!.map(Number);
  if (pressureList.test(sheet.values)) return crankingReadings(measurements, confirmed);
  if (!sheet.unlabeled) return;
  // A new order can confirm disputed labels only if every row agrees.
  const labels = [...sheet.values.matchAll(cylinderId)].map(hit => Number(hit[1]));
  if (labels.length === confirmed.length && labels.every((id, i) => id === confirmed[i])) {
    return crankingReadings(sheet.values + ". same conditions");
  }
  return crankingReadings(measurements);
}

export function cylinderSealingGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const previous = earlier?.split(/(?:^|\s)A[.)]\s+/i)[0].toLowerCase() ?? "";
  const revision = measurementRevision(stem);
  const suppliesObservation = /^(?:yes,? |the shop (?:heard|found) |i (?:hear|heard) |there (?:is|was) )?(?:air |hiss|bubbles|(?:it was |confirmed )?(?:at )?(?:compression tdc|tdc on the compression stroke))/.test(stem);
  const canContinue = leakage.test(previous) && !otherCircuit.test(previous) && !revision
    && !/\b(?:new|different|another|other) (?:test|vehicle|cylinder|engine)\b/.test(stem)
    && (sameTest.test(stem) || suppliesObservation);
  const text = canContinue ? previous + ". " + stem : revision?.text ?? stem;
  if (otherCircuit.test(text)) return undefined;
  const pending = unperformedLeakageTest(text);
  if (pending) return pending;
  if (leakage.test(text) && /\b(?:cyl(?:inder)?|compression|tdc|piston|valves?|spark plug)\b/.test(text)) {
    const tested = text.replace(/\b(?:adjacent|neighbou?ring|next) cylinder\s*#?\s*\d+\b/g, "");
    const cylinders = new Set([...tested.matchAll(cylinderId)].map(match => match[1]));
    if (cylinders.size > 1) return guidance(evidence.path, "Separate the cylinder test results",
      "Keep the piston position, measured leakage and air outlet together for each tested cylinder.", "Which cylinder was pressurized for the reported outlet?");
    return leakDown(text);
  }
  if (/\brelative compression\b/.test(text)) return guidance(evidence.relative, "Compare the cylinders’ relative cranking effort",
    "Similar peaks indicate balance across the cylinders. A repeatably weak peak calls for cylinder identification and confirmation. " + evidence.relative.relationship);
  if (!/\bcompression\b/.test(text)) return undefined;
  return wetRetest(text) ?? crankingReadings(text);
}

export function cylinderLeakReportInquiry(report: string, question: string, updates: readonly string[]): ConsumerGuidance | undefined {
  if (!updates.length && /\b(?:rings?|sealing|compression)\b/.test(question) && /\b(?:prove|confirm|compare|conclude|indicate|mean|show)\b/.test(question)
    && /\bwet\b/.test(report) && workshopReport(report).length === 2) {
    const [initial, retest] = workshopObservations([report]).facts;
    if (initial?.test === "compression" && retest?.test === "compression" && initial.status === "observed" && retest.status === "observed"
      && initial.condition !== "wet" && retest.condition === "wet" && initial.position !== retest.position) {
      return { testComparisonStatus: "INCOMPARABLE", ...guidance(evidence.cranking, "The compression readings came from different cylinders",
        `The first result belongs to cylinder ${initial.position} and the wet result belongs to cylinder ${retest.position}. That comparison cannot establish ring sealing in either cylinder. Compare dry and wet readings on the same cylinder under the prescribed cranking conditions.`) };
    }
  }
  if (!updates.length && /leak[- ]?down|leakage test/.test(report)) {
    const pending = unperformedLeakageTest(report + ". " + question);
    if (pending) return pending;
  }
  if (!leakage.test(report) || !/\b(?:path|outlet|valve|sealing|escape)\b/.test(question)) return;
  let capture = report;
  let result = cylinderSealingGuidance(`${capture}. ${question}`);
  for (const raw of updates) {
    const update = raw.trim().toLowerCase().replace(/[.!]$/, "");
    if (!result?.question || update.includes("?") || measurementRevision(update)
      || /\b(?:new|different|another|previous|other) (?:test|vehicle|cylinder|engine)\b/.test(update)
      || (!sameTest.test(update) && !compressionTdc.test(update) && !cylinderLeakFindings(update).length)) return;
    capture += ". " + update;
    result = cylinderSealingGuidance(`${capture}. ${question}`);
  }
  return result;
}
