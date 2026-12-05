import type { ConsumerGuidance } from "./consumer-guidance";
import { cylinderLeakPaths, cylinderSealingEvidence as evidence } from "./cylinder-sealing-evidence";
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

const escapeSignal = /\b(?:air (?:was |is )?(?:coming|escaping|escapes?|escaped|leaks?|leaking|hisses?|heard|at|from)|(?:heard|hear|felt|feel) air|hiss(?:ing)? (?:at|from)|bubbles? (?:appear\w* |seen |formed |were |are )?(?:in|at|from))\b/;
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

function leakDown(text: string) {
  const reported = observations(text);
  const position = reported.some(clause => compressionTdc.test(clause));
  if (!position || wrongSetup.test(text) || /\b(?:not|never|unsure|uncertain)\b.{0,20}\b(?:tdc|top dead cent(?:er|re))\b/.test(text))
    return guidance(evidence.static, "Confirm the leak-down test position", "An open valve or a piston that moved during the test can produce a misleading escape path.",
      "Was the piston at top dead center on the compression stroke with both valves closed, and what leakage reference applies to this tester and engine?");

  const paths = cylinderLeakPaths.filter(path => reported.some(clause => {
    if (/\b(?:while running|before the test|yesterday|another test|while idling)\b/.test(clause)) return false;
    const escape = escapeSignal.exec(clause);
    return escape && path.outlet.test(clause.slice(escape.index + escape[0].length));
  }));
  const comparison = leakageComparison(text, reported);
  const numeric = comparison ? comparison.detail + " " : "";
  if (paths.length === 1) return guidance(evidence.path, comparison?.within ? "Leakage meets the supplied limit" : "Check " + paths[0].label, numeric + paths[0].interpretation,
    comparison ? "Was the outlet repeatable under the specified test conditions?" : "How does the measured leakage compare with the applicable limit or the other cylinders on the same tester?");
  if (paths.length > 1) return guidance(evidence.path, "More than one leakage path was reported",
    numeric + "The reported outlets point toward " + paths.map(path => path.label).join(" and ") + ". Verify the test position and each outlet separately before choosing a repair.");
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

function crankingReadings(text: string): ConsumerGuidance | undefined {
  const list = /(?:^|[\s:])((?:\d+(?:\.\d+)?\s*(?:,\s*(?:and\s+)?|\/\s*|and\s+)){1,15}\d+(?:\.\d+)?)\s*(psi|kpa|mpa|bar)\b/g;
  const lists = [...text.matchAll(list)];
  const labels = [...text.matchAll(/\bcyl(?:inder)?\s*#?\s*(\d+)\s*(?:[:=]|was|read|reads|at)\s*(\d+(?:\.\d+)?)\s*(psi|kpa|mpa|bar)\b/g)];
  if (!lists.length && labels.length < 2) return undefined;
  const matched = observations(text).some(clause => matchedConditions.test(clause));
  const allUnits = [...text.matchAll(unitPattern)].map(hit => hit[1]);
  const comparison = guidance(evidence.cranking, "Confirm comparable cylinder readings", evidence.cranking.relationship,
    "What did each labeled cylinder measure with the same gauge, cranking speed and test setup?");
  if (!matched || /\b(?:firing order|different|unequal|slowing|not|wet|retest|expected|hypothetical|instead|if)\b/.test(text)
    || new Set(allUnits).size !== 1 || (lists.length && labels.length)) return comparison;

  let values: number[];
  let positions: number[];
  if (labels.length) {
    positions = labels.map(hit => Number(hit[1]));
    if (new Set(positions).size !== labels.length || allUnits.length !== labels.length || positions.includes(0)
      || [...text.matchAll(cylinderId)].length !== labels.length) return comparison;
    values = labels.map(hit => Number(hit[2]));
  } else {
    if (lists.length !== 1 || allUnits.length !== 1 || /\d\s*[,/]\s*$/.test(text.slice(0, lists[0].index))
      || /(?:^|[\s,:/])-\s*\d/.test(text)) return comparison;
    values = lists[0][1].match(/\d+(?:\.\d+)?/g)!.map(Number);
    positions = values.map((_, i) => i + 1);
  }
  if (!values.every(Number.isFinite)) return comparison;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const ids = positions.filter((_, i) => values[i] === low);
  const unit = unitLabel[allUnits[0]];
  const ordered = labels.length > 0 || /\b(?:in )?cylinder (?:number )?order\b/.test(text);
  const name = ordered ? "Cylinder" : "Reading";
  const title = high === low ? "All reported cylinder pressures are equal" : name + (ids.length > 1 ? "s " : " ") + ids.join(" and ") + (ids.length > 1 ? " are lowest" : " is lowest");
  return guidance(evidence.cranking, title,
    `The readings span ${low} to ${high} ${unit}, a spread of ${Number((high - low).toFixed(5))} ${unit}. ` +
    (ordered ? "Compare the minimum and spread with the engine’s service limits." : "Match each position on the sheet to its cylinder and check the engine’s minimum pressure and permitted spread."));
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
