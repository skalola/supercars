import { WorkshopComparisonControls } from "./workshop-comparison-controls";
import { workshopEventOrder, type EventTime } from "./workshop-event-order";
import { billedRotation, datedExchangeDocument, frontWheelMove, plannedFrontExchange } from "./front-wheel-positions";
import { mechanic100Sources } from "./mechanic-100-sources";

const roadsUnchanged = /^(?:both (?:runs|tests|checks|passes) (?:were )?(?:on|used)|we used) the same (?:level|flat) (?:test )?(?:surface|road|stretch|lane)$/;
const exchange = /^(?:(?:a shop|the shop|the technician|we|i|they) )?(?:swapped|crossed|interchanged|exchanged|switched) (?:just |only )?(?:the )?(?:two |both )?(?:matching )?(?:non[- ]directional )?front (?:wheels|tires|tyres|wheel assemblies)(?: (?:side[- ]to[- ]side|left (?:to|for) right|across the axle|with each other))?$|^(?:the )?(?:two |both )?front (?:wheels|tires|tyres) were (?:swapped|exchanged|crossed) (?:side[- ]to[- ]side|left to right)$/;
const direction = /^(?:(?:on the first pass|on the second pass|before(?:hand)?|initially|originally|now|afterward[s]?|after the swap|after the exchange)[,:]? )?(?:(?:the |my |our )?(?:car|steering|vehicle|truck)|it) (?:still |used to )?(?:pulls?|pulled|drifts?|drifted|tugs?|tugged|wander(?:s|ed)?|went) (?:to (?:the )?)?(left|right)(?: on (?:a|the|that) (?:same |level |flat |left-sloping |right-sloping )*(?:test )?(?:road|surface|stretch|lane))?$/;
type PullPhase = "before" | "after";
type PullSide = "left" | "right";
function cardDirections(line: string) {
  const body = line.replace(/^(?:job card|work order|road test|shop note)(?: says | reads |:\s*)/, "").replace(/^pulls?[: ]+/, "");
  const fields = body.split(/,? and |, |\s*\/\s*/);
  const points: Partial<Record<PullPhase, PullSide>> = {};
  for (const field of fields) {
    const phaseFirst = /^(before|after)[: ]+(?:pulls? )?(left|right|l|r)$/.exec(field);
    const sideFirst = /^(?:pulls? )?(left|right|l|r) (before|after)$/.exec(field);
    if (!phaseFirst && !sideFirst) return;
    const phase = (phaseFirst?.[1] ?? sideFirst![2]) as PullPhase;
    if (points[phase]) return;
    points[phase] = (phaseFirst?.[2] ?? sideFirst![1]).startsWith("l") ? "left" : "right";
  }
  return points;
}
const pendingDescription = {
  recommended: "The ticket recommends exchanging the front wheels.",
  planned: "The front wheel exchange is listed as a plan.",
  deferred: "The exchange was deferred.",
  declined: "The exchange was declined.",
  authorized: "The exchange was authorized.",
};
const surface = /\b(?:level|flat) (?:test )?(?:road|surface|stretch|lane)\b/;
const repeated = /\b(?:same (?:level |flat )?(?:test )?(?:road|surface|stretch|lane)|identical conditions)\b/;
const source = mechanic100Sources.toyotaRoadCrown;

export function frontTireExchange(statements: string[]) {
  let oneWay: "left" | "right" | "listed" | undefined;
  let planned: ReturnType<typeof plannedFrontExchange>;
  let untimedMove = false, conflictingTime = false;
  let documentTime: EventTime | undefined;
  let partialBound: ReturnType<typeof workshopEventOrder>["bound"];
  let outsideRuns: "no move" | "before" | "after" | undefined;
  let laterObservationRecorded = false, invoice = false;
  let namedPull = false, hasCard = false;
  let swapped = false, level = false, repeat = false;
  let relative: "reversed" | "unchanged" | undefined;
  let before: string | undefined, after: string | undefined;
  let slopeChanged = false;
  const controls = new WorkshopComparisonControls("wheel");
  const grades: { before?: string; after?: string } = {};
  const clauses = statements.flatMap(s => s.split(/,? and (?:then )?(?=(?:it|the car|the vehicle) )|, (?=(?:now|afterward) )/));
  // An observation can date an intervention even when the writer describes
  // its result first ("then drifted right after ..."). Feed the same ordered
  // facts to the comparison used for separate workshop statements.
  const ordered = clauses.flatMap(line => {
    // Accept the completed action on either side of the observation. A
    // rotation without a stated cross-axle pattern does not establish a swap.
    const action = String.raw`(?:rotating|swapping|exchanging|crossing) (?:the |both )?front (?:tires|tyres|wheels) (?:left to right|side[- ]to[- ]side|with each other)`;
    const preceding = new RegExp(`^after (${action}), (.+)$`).exec(line);
    const following = new RegExp(`^(.+) after (${action})$`).exec(line);
    if (preceding || following) return ["the front wheels exchanged places", preceding?.[2] ?? following![1]];
    const joined = /^(.+?),? then (pulled|drifted|tugged) (left|right) after ((?:we|they|the shop|i) (?:exchanged|swapped|crossed) (?:the )?front (?:wheels|tires|tyres)) and drove on ((?:a|the) (?:left-sloping|right-sloping|flat|level) (?:road|lane|surface|stretch))$/.exec(line);
    if (!joined || !direction.test(joined[1])) return [line];
    return [joined[1], "the front wheels exchanged places", `it ${joined[2]} ${joined[3]} on ${joined[5]}`];
  });
  for (const line of ordered) {
    if (controls.record(line, swapped && !after)) continue;
    if (/^(?:(?:the (?:second|return|later)|that) (?:run|test|pass) (?:was|took place) on (?:a |the )?(?:opposite|different|reverse) (?:camber|road crown|slope|crossfall)|(?:the )?(?:road (?:slope|crown)|camber|crossfall) (?:changed|was different|was reversed)(?: between (?:runs|tests|passes))?)$/.test(line)) {
      if (line.startsWith("that ") && !laterObservationRecorded) return;
      slopeChanged = true;
      continue;
    }
    if (untimedMove && line === "the exchange was between the recorded runs") {
      swapped = true;
      continue;
    }
    if (oneWay && line === "the reciprocal exchange was confirmed") {
      oneWay = undefined;
      continue;
    }
    if (billedRotation(line)) {
      invoice = true;
      continue;
    }
    if (invoice && /^(?:(?:it |the invoice )?(?:does not|doesn't|did not|didn't) (?:list|show|record) (?:the )?(?:starting|before|original) (?:or|and) (?:ending|after|final) positions|no (?:positions|wheel positions|rotation pattern)(?: (?:listed|given|recorded))?)$/.test(line)) continue;
    if (hasCard && line === "the letters describe the steering pull") {
      namedPull = true;
      continue;
    }
    const arrival = /^(?:(?:the|my|our) (?:car|truck|wagon|vehicle)|it) (?:pulled|drifted) (left|right) (?:going in|on the way in) and (left|right) (?:coming out|on the way (?:out|home))$/.exec(line);
    if (arrival) {
      if (before || after) return;
      before = arrival[1];
      after = arrival[2];
      namedPull = laterObservationRecorded = true;
      continue;
    }
    const recorded = cardDirections(line);
    if (recorded) {
      hasCard = true;
      namedPull ||= /\bpulls?\b/.test(line);
      if ((before && recorded.before) || (after && recorded.after)) return;
      before ??= recorded.before;
      after ??= recorded.after;
      continue;
    }
    const pending = plannedFrontExchange(line);
    if (pending) {
      planned = pending;
      continue;
    }
    if (planned && /^(?:no[, ]+)?(?:no (?:wheel|tire|tyre)s? (?:moved|were moved)|(?:none|nothing)(?: (?:was )?moved)?|(?:we|the shop) (?:did not|didn't) (?:move|swap|exchange) (?:any|the front) (?:wheels|tires|tyres))(?: between (?:the|those) (?:two )?(?:runs|passes))?$/.test(line)) {
      outsideRuns = "no move";
      continue;
    }
    const { action: moveText, time, bound } = workshopEventOrder(line);
    if (time && datedExchangeDocument(moveText)) {
      documentTime = time;
      continue;
    }
    const movement = frontWheelMove(moveText);
    if (time && time !== "between" && (movement === "left" || movement === "right" || movement === "listed")) return;
    if (movement === "left" || movement === "right" || movement === "listed") {
      if (swapped && (!oneWay || oneWay === "listed" || movement === "listed" || oneWay === movement || after)) return;
      oneWay = oneWay ? undefined : movement;
      swapped = true;
      continue;
    }
    if (movement === "exchange" || exchange.test(moveText) && /\bcrossed\b|side[- ]to[- ]side|left (?:to|for) right|across the axle|with each other/.test(moveText)) {
      if (time === "conflicting") {
        conflictingTime = true;
        continue;
      }
      if (time === "after" || time === "before") {
        if (outsideRuns && outsideRuns !== time) conflictingTime = true;
        outsideRuns = time;
        continue;
      }
      if (time === "uncertain" || ((planned || laterObservationRecorded) && !time)) {
        partialBound = bound;
        untimedMove = true;
        continue;
      }
      if (swapped) return;
      swapped = true;
      continue;
    }
    // A relative observation records the relationship even when neither compass side is known.
    const relation = /^(?:the |our |my )?(?:steering )?pull (reversed|changed direction|switched sides|stayed the same|stayed on the same side)(?: (?:after the (?:swap|exchange)|afterward))?(?: on the same (?:flat|level) (?:road|surface|stretch|lane))?(?: with (?:tire |tyre )?pressures matched)?$/.exec(line);
    if (relation) {
      if (!swapped || relative) return;
      relative = relation[1].startsWith("stayed") ? "unchanged" : "reversed";
      laterObservationRecorded = namedPull = true;
      level ||= surface.test(line);
      repeat ||= repeated.test(line);
      continue;
    }
    const locationFirst = /^on (a|the) ((?:level|flat|same) (?:road|lane|stretch|surface)),? (.+)$/.exec(line);
    const located = locationFirst ? `${locationFirst[3]} on ${locationFirst[1]} ${locationFirst[2]}` : line;
    const observation = located.replace(/ (?:later|on the (?:second|next) (?:run|pass))$/, "");
    const explicitlyLater = observation !== located || /^(?:now|after|on the second pass)/.test(observation);
    const sample = direction.exec(observation);
    if (sample) {
      namedPull = true;
      // A second observation dates the symptom. It cannot date a proposed exchange.
      const second = swapped || (explicitlyLater && Boolean(before));
      if ((second ? after : before) || (explicitlyLater && !second)) return;
      if (/^(?:before|originally|initially|on the first pass)/.test(line) && second) return;
      if (second) {
        after = sample[1];
        laterObservationRecorded = true;
      } else before = sample[1];
      const grade = /\b(flat|level|left-sloping|right-sloping) (?:test )?(?:road|surface|stretch|lane)\b/.exec(line)?.[1];
      if (grade) grades[second ? "after" : "before"] = /flat|level/.test(grade) ? "level" : grade;
      level ||= surface.test(line);
      repeat ||= repeated.test(line);
      continue;
    }
    if (/^(?:(?:tire|tyre) )?pressures and alignment (?:were|are) (?:in spec|within specification)$/.test(line)) continue;
    if (/^(?:the )?same (?:flat|level) (?:road|lane|surface|stretch) for both (?:runs|passes|tests|checks)$/.test(line) || roadsUnchanged.test(line)) {
      level = repeat = true;
      continue;
    }
    return;
  }
  const sources = [{ label: source.title, href: source.href }];
  if (documentTime && !swapped && !outsideRuns && !untimedMove) return {
    title: "Confirm the timing of the wheel exchange",
    detail: (documentTime === "before" || documentTime === "after" ? `The paperwork was prepared ${documentTime} both observations.` : "The note dates the paperwork.")
      + " The timing of the physical wheel exchange is still unknown.",
    question: "Did the front wheels actually exchange positions between those two observations?",
    confirmation: "between the runs, we swapped lf and rf", sources };
  if (invoice && !swapped && !outsideRuns && !untimedMove) return {
    title: "Confirm the rotation pattern",
    testComparisonStatus: "INCOMPARABLE" as const,
    detail: "The invoice records a tire rotation. It does not say which assemblies changed sides or axles, so it cannot identify the tire responsible for the pull.",
    question: "What were the starting and ending positions of the wheels between the two observations?", sources };
  if (hasCard && !namedPull && swapped && !oneWay) return {
    title: "Confirm what the direction labels describe",
    detail: "The note documents a front wheel exchange. The before-and-after letters need a quantity before they can be used to interpret the test.",
    question: "Do the letters describe the direction the vehicle pulled on each run?", confirmation: "the letters describe the steering pull", sources };
  if (conflictingTime || (outsideRuns && swapped)) return { title: "Clarify which exchange the pull readings describe",
    detail: "The note describes more than one movement or conflicting timing.",
    question: "Which wheel positions correspond to the first and second pull readings?", sources };
  if (outsideRuns) return { title: "The readings cannot isolate the front pair",
    detail: (outsideRuns === "no move" ? "No wheels moved between the two runs." : `The shop exchanged the wheels ${outsideRuns} both runs.`) + " The pull directions alone cannot identify a tire.", sources };
  if (!swapped && (planned || untimedMove)) {
    const directions = before && after ? `The pull was recorded as ${before} and then ${after}. ` : "";
    const status = planned ? pendingDescription[planned] : "";
    const timing = partialBound === "after-first" ? "The exchange followed the first run. Its timing relative to the second run is unclear."
      : partialBound === "before-second" ? "The exchange preceded the second run. Its timing relative to the first run is unclear."
      : "The exchange was reported, but its timing relative to the runs is unclear.";
    return { title: "Confirm what changed between the runs",
      detail: directions + (untimedMove ? timing : status + " Its completion between the runs has not been established."),
      question: untimedMove ? "Did that exchange happen between the two recorded runs?" : "Which wheels, if any, did the shop actually move between those two runs?",
      confirmation: untimedMove ? "the exchange was between the recorded runs" : undefined, sources };
  }
  if (!swapped) return;
  if (oneWay) return { title: "Confirm which front wheel assemblies moved",
    detail: oneWay === "listed" ? "The worksheet names both front positions without saying what moved." : "The note records one front wheel moving across the axle. The other wheel’s destination affects the interpretation.",
    question: "Were the left-front and right-front wheel assemblies exchanged with each other?", sources,
    confirmation: "the reciprocal exchange was confirmed" };
  const conditions = controls.describe();
  const differentSlope = slopeChanged || (grades.before && grades.after && grades.before !== grades.after);
  if (conditions.detail || differentSlope) {
    const observed = before && after ? `The pull was ${before} before the exchange and ${after} afterward.` : "";
    const road = differentSlope ? "Road slope and tire position both changed, so this comparison cannot isolate a tire." : "";
    return { title: differentSlope ? "The road slope changed between runs" : "Separate the wheel exchange from other changes",
      ...(differentSlope || conditions.changed ? { testComparisonStatus: "INCOMPARABLE" as const } : {}),
      detail: [observed, road, conditions.detail, !differentSlope && "The front wheel positions changed as well. The comparison cannot isolate a tire."].filter(Boolean).join(" "),
      question: conditions.changed ? `With the ${conditions.changed} held at specification, which way did it pull before and after a permitted exchange on the same level stretch?`
        : "What did the shop observe before and after the exchange on the same level stretch?", ...conditions.clarification, sources };
  }
  if (relative && before && after && (relative === "unchanged") !== (before === after)) return {
    title: "Clarify the pull direction on each run", detail: "The recorded directions disagree with the reported change after the exchange.",
    question: "Which direction did the steering pull on each pass?", sources };
  if (!relative && (!before || !after)) return { title: "Compare the pull before and after the exchange", detail: "Swapping the front pair changes their positions.",
    question: `Which way did the vehicle pull ${!before ? "before" : "after"} the front wheels were exchanged?`, sources };
  const observed = before && after ? `The pull was ${before} before the exchange and ${after} afterward.`
    : relative === "reversed" ? "The pull changed direction after the exchange." : "The pull kept the same direction after the exchange.";
  if (!level || !repeat) return { pairReversed: relative === "reversed" || Boolean(before && after && before !== after), title: "Confirm the road condition", detail: `${observed} ${relative === "reversed" || (before && after && before !== after) ? "This supports a possible tire-related pull, but both assemblies moved. It cannot identify which one. To isolate the individual assembly, a shop can compare one at a time against a compatible known-good assembly under matched conditions. " : ""}Road slope can also change steering pull.`,
    question: "Were both checks on the same level stretch under comparable conditions?", confirmation: "both checks were on the same level surface", sources };
  if (relative === "unchanged" || (before && before === after)) return { title: "The pull stayed on the same side", detail: `${before && after ? `It pulled ${before} in both runs.` : observed} The exchange did not isolate a front tire as the source of the pull. Have the shop check road, tire and chassis contributions before selecting a part.`, sources };
  return { title: "The pull follows the front tire positions", detail: `${before && after ? `It pulled ${before} before the exchange and ${after} afterward on the same level surface.` : observed} That implicates the front tire/wheel pair. Both moved, so this test alone cannot identify which one. Alignment needs its own measurement. A shop can isolate the individual assembly with a permitted comparison against a known-good one.`, sources };
}
