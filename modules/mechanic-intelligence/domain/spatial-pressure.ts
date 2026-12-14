import { projectStations } from "./station-binding";
import { calculateEngineering } from "./engineering-tools";
import { bindPhysicalMeasurements, projectPhysicalContext } from "./physical-measurement-binding";
import { locatedWorkshopReport } from "./workshop-report";

const airPath = /\b(?:air (?:path|duct|stream)|airflow|duct(?:ing)?|plenum|ventilation)\b/;
const objective = /\b(?:bracket\w*|attributed|equivalent measurements|locali[sz]\w*|isolat\w*|restrict\w*|block\w*|pressure (?:loss|difference)|(?:pressure|working) drop|difference be assigned|\bdrop\b|where|which (?:part|section|segment|span)|what (?:does|can|difference))\b/;
const measured = /\b(?:measur\w*|record\w*|read\w*|observ\w*|logged|shown|showed)\b/;
const pressure = /\b(?:static pressure|differential pressure|pressure (?:drop|difference|readings?|taps?))\b|\b(?:pa|kpa|mbar|in\.?\s*w\.?\s*c\.?)\b/;
const immediatePair = /\b(?:immediately|directly|just) (?:upstream and downstream|before and after|on (?:both|either) sides?) (?:of )?(?:the |a )?[\w-]+/;
const remotePair = /\b(?:far (?:upstream|downstream)|remote|across (?:the )?(?:entire|whole) (?:duct|system|air path)|between (?:the )?(?:duct )?inlet and outlet|(?:several|multiple) (?:sections|branches|fittings|components) (?:between|apart))\b/;
const sameEvent = /\b(?:simultaneous(?:ly)?|synchroni[sz]ed|concurrent(?:ly)?|at the same (?:time|instant)|time[- ]aligned|same (?:instant|time|capture|run|test|operating point)|(?:read|recorded|sampled|measured) together|differential (?:gauge|manometer|transducer))\b/;
const differentEvent = /\b(?:separately|separate (?:tests?|runs?|events?|captures?|measurements?)|different (?:flows?|(?:fan|blower) speeds?|settings?|runs?|loads?|times?)|changed (?:the )?(?:fan|blower|load|flow|speed|setting)|(?:later|afterward|afterwards)|(?:sequential|successive) readings)\b/;
const stableFlow = /\b(?:steady|stable|constant|fixed|unchanged|same|matched) (?:air)?(?:flow|flow rate|blower speed|fan speed|operating conditions?|load)\b/;
const adverseSetup = /\b(?:different (?:references?|datums?|pressure types?)|(?:static (?:and|versus) total|total (?:and|versus) static) pressure|revers(?:e|ed|ing) (?:air)?flow|(?:fan|blower) (?:between|inside)|(?:branch|leak|fan|blower) between (?:the )?taps)\b/;
const positiveDrop = /\b(?:measur\w*|record\w*|read\w*|observ\w*|logged|showed)\b[^;!?]{0,75}?(?<![-\d.])(?:[1-9]\d*(?:\.\d+)?|0\.\d*[1-9]\d*)\s*(?:pa|kpa|mbar|in\.?\s*w\.?\s*c\.?)\b[^;!?]{0,20}\b(?:drop|loss)\b/;
const unclear = /\b(?:not measured|not recorded|hypothetical|estimated|assumed|expected|might be|rated|should be|no (?:pressure )?(?:drop|loss)|negative (?:drop|loss))\b/;
const pointReading = /(-?\d+(?:\.\d+)?)\s*(pa|kpa|mbar|in\.?\s*w\.?\s*c\.?)\s+(upstream|downstream)\b/g;
const sameReference = /\b(?:same|common|shared)[ -](?:(?:pressure|gauge) )?(?:reference|datum)\b/;

function reportsPositivePressureDrop(report: string) {
  if (positiveDrop.test(report)) return true;
  if (!sameReference.test(report)) return false;
  const readings = [...report.matchAll(pointReading)];
  if (readings.length !== 2) return false;
  const upstream = readings.find(reading => reading[3] === "upstream");
  const downstream = readings.find(reading => reading[3] === "downstream");
  return Boolean(upstream && downstream && upstream[2] === downstream[2] &&
    Number.isFinite(Number(upstream[1])) && Number.isFinite(Number(downstream[1])) && Number(upstream[1]) > Number(downstream[1]));
}

const matchedChecks = [
  "Compare static pressure at taps immediately upstream and downstream of the same section, at the same steady airflow and against a common reference.",
  "Check the duct layout for branches, leakage, or a fan between taps before attributing the difference to one component.",
];

const quantity = String.raw`([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(mpa|kpa|hpa|pa|mbar|bar|psi|megapascals?|kilopascals?|hectopascals?|pascals?|millibars?|bars?)\b(?:\s*\(?\s*(gauge|absolute)\b\)?)?`;
const directedPoint = new RegExp(String.raw`\b(upstream|downstream)(?:\s+(?:tap|port|pickup|pressure|reading))?\s*(?:(?:[:=])\s*|(?:was|is|read|recorded|showed)\s+)?${quantity}`, "g");
const valueAtRole = new RegExp(String.raw`${quantity}\s+(?:measured\s+)?(?:(?:at|on)\s+)?(?:the\s+)?(upstream|downstream)(?:\s+(?:tap|port|pickup|gauge|side))?\b(?!\s+of\b)`, "g");
const valueThenEndpoint = new RegExp(String.raw`${quantity}\s+(before|after|upstream of|downstream of)\s+(?:the |an? )?([a-z-]+(?: [a-z-]+){0,3}?)(?=\s+(?:and|at|during|with|using)\b|[,.;!?]|$)`, "g");
const labelledPoint = new RegExp(String.raw`\b(?:tap|port|pickup)\s+(before|after|upstream of|downstream of)\s+(?:the |a )?([a-z-]+(?: [a-z-]+){0,3}?)\s+(?:was|is|read|showed)\s+${quantity}`, "g");
const pressureUnit = {
  mpa: "MPa", megapascal: "MPa", kpa: "kPa", kilopascal: "kPa",
  pa: "Pa", pascal: "Pa", hpa: "Pa", hectopascal: "Pa", mbar: "Pa", millibar: "Pa",
  bar: "bar", psi: "psi",
} as const;
const scaledToPa = new Set(["hpa", "hectopascal", "mbar", "millibar"]);
const orderedPoint = new RegExp(String.raw`\b(?:just |immediately |directly )?(ahead of|upstream of|before|after|downstream of|in|at) (?:the |a |that )?([a-z-]+(?: [a-z-]+){0,4}?)(?:\s+and\s+(?:in|at|on)\s+(?:the |a )?[a-z-]+(?: [a-z-]+){0,3}?)?\s+(?:(?:the )?(?:static |gauge )?pressure\s+|it\s+)?(?:was|is|stayed(?: at)?|remained(?: at)?|read)\s+${quantity}`, "g");

function projectedTap(point: RegExpMatchArray, valueIndex: number, label?: string) {
  const token = point[valueIndex + 1];
  const normalized = token === "psi" ? token : token.replace(/s$/, "");
  const unit = pressureUnit[normalized as keyof typeof pressureUnit];
  const value = Number(point[valueIndex]) * (scaledToPa.has(normalized) ? 100 : 1);
  return { label, reading: { value, unit }, reference: point[valueIndex + 2] };
}

// Separate the operation from endpoint discovery. Query terms may
// nominate a subtraction but never supply a station, reading or condition.
function pressureDifference(question:string) {
  return /\b(?:difference|differential|drop|change|loss|delta|subtract\w*|minus|rise|signed|decrease|increase)\b/.test(question) &&
    /\b(?:pressures?|upstream|downstream|taps?|inlet|outlet|pa|kpa|psi)\b/.test(question) &&
    !/\b(?:ratio|percent\w*|per (?:met\w*|foot|unit)|power|force|energy|downstream minus upstream|outlet minus inlet)\b/.test(question);
}

// Project an observation by clause ownership when adjacency to the
// number is not informative. Never use graph-wide nearest-number matching.
function stationClauses(report:string) {
  return report.split(/(?<=[.;])\s+|\s+(?:and|while|whereas|but)\s+(?=(?:the |a )?(?:upstream|downstream|inlet|outlet)\b)/)
    .map(clause => {
      const [state] = projectPhysicalContext([clause]);
      if (!state || state.upstream === state.downstream || !/\b(?:upstream|downstream|inlet|outlet)\b/.test(clause)) return clause;
      const direction = state.upstream ? "upstream" : "downstream";
      const normalized = clause.replace(/\b(?:inlet|outlet)\b/g,direction);
      const values = [...normalized.matchAll(new RegExp(quantity,"g"))];
      if (values.length !== 1 || /\b(?:target|limit|range|capacity|rating|rated|nominal|maximum|minimum|label|assum\w*|expect\w*|would|should|could|not|no|never|without|spec\w*|earlier|another|difference|drop|offset|accuracy|resolution|uncertain\w*|tolerance|change|loss|total|across|estimated)\b|[±<>]|\d[,]\d|\d\s+\d|\b(?:absolute|gauge)\s+(?:pressure|reading)/.test(normalized)) return normalized;
      if (!/\b(?:measur\w*|read\w*|record\w*|show\w*|register\w*|indicat\w*|log\w*|pressure|gauge|tap|port|sensor|probe|station|pickup)\b/.test(normalized)) return normalized;
      const [value] = values;
      if (/^[\/·^]/.test(normalized.slice(value.index!+value[0].length))) return normalized;
      // Preserve the station identity and the original quantity with its
      // units. Operating point and reference checks use the unmodified report.
      return direction+" pressure: "+value[0];
    });
}

function measuredSpan(report: string, question: string, projected = false) {
  const path = /\b(?:pressure (?:taps?|pickups?|ports?|readings?)|static (?:pressure|taps?|ports?|gauges?)|duct|plenum)\b/.test(report) ||
    (/\b(?:taps?|gauges?|inlet|outlet)\b/.test(report) && (/\b(?:pressure|loss|static reading)\b/.test(report) || new RegExp(quantity).test(report)));
  if ((!path && !projected) || !pressureDifference(question) && !/\b(?:locali[sz]\w*|pressure (?:drop|difference)|which segment|which span|isolat\w*|assigned|across (?:the |this )?(?:unit|component)|working drop|drop|loss be attributed|equivalent measurements|difference does|assign the whole)\b/.test(question)) return;
  const states = projectPhysicalContext(report.split(/(?<=[.;])\s+/));
  const upstreamStates = states.filter(state => state.upstream && !state.downstream);
  const downstreamStates = states.filter(state => state.downstream && !state.upstream);
  const distinctStates = upstreamStates.some(a => downstreamStates.some(b =>
    a.stopped && b.flowing || a.flowing && b.stopped || a.isolated && b.loaded || a.loaded && b.isolated,
  ));
  if (distinctStates) return {
    title: "The pressure observations come from different operating states",
    detail: "The endpoint records describe different flow or load states. Regardless of the values or units, they cannot establish the pressure difference during one operating event.",
    nextChecks: ["Document both identified stations together at the same flow and load with a common gauge reference, or use a differential instrument across the same section."],
  };
  const activeBetween = /\b(?:inlet|upstream) of (?:the |a )?(?:compressor|pump|fan|blower)\b/.test(report) &&
    /\b(?:outlet|downstream) of\b/.test(report);
  if (activeBetween) return {
    title: "The taps do not isolate the requested component",
    detail: "The taps span an intervening pressure-changing component. Their difference cannot be assigned to the requested component alone.",
    nextChecks: ["Obtain simultaneous comparable pressure readings that bracket the requested component directly under the same flow and load."],
  };
  const noFlow = /\b(?:before (?:the )?(?:flow|pump|blower) (?:started|began)|no[- ]flow|without flow|flow stopped|(?:fan|blower|pump) (?:was |already )?(?:off|stopped))\b/.test(report);
  const loadChanged = (noFlow || /\b(?:before (?:a |the )?load was applied|before loading|while unloaded)\b/.test(report)) &&
    /\b(?:after (?:a |the )?load changed|after (?:a |the )?load was applied|under load|loaded (?:run|test|check|flow)|during flow|with flow|(?:fan|blower|pump) restarted)\b/.test(report);
  const speedChanged = /\bbefore [^.;]{0,38}\b(?:changed speed|speed changed)\b/.test(report) &&
    /\b(?:after|once|when) [^.;]{0,34}\b(?:faster|slower|new|different) speed\b/.test(report);
  const sharedZeroMissing = /\b(?:(?:no|not(?: an?)?) (?:documented |verified |known )?common (?:(?:gauge|pressure) )?(?:zero|datum|reference)|no (?:gauge|sensor|transducer)[ -]zero record|(?:zeros?|references?) (?:differ|do not match))\b/.test(report);
  const missingReference = /\b(?:reference (?:was |is )?(?:unrecorded|unknown|not (?:given|recorded|identified))|(?:notes|record) (?:do not|does not|did not) (?:identify|give|record) [^.;]*\breference)\b/.test(report);
  const asynchronous = differentEvent.test(report) && /\bupstream\b/.test(report) && /\bdownstream\b/.test(report) &&
    [...report.matchAll(directedPoint)].length === 2;
  if (loadChanged || speedChanged || sharedZeroMissing || missingReference || asynchronous) return {
    title: "These pressure readings do not establish a working drop",
    detail: (loadChanged ? "The endpoint readings were taken at different load states or flow states. " :
      speedChanged ? "The endpoint readings were taken before and after a speed change. " :
      asynchronous ? "The readings were not established as simultaneous. " : "") +
      (sharedZeroMissing ? "The report does not establish a common gauge zero or pressure reference. " :
      missingReference ? "The reference for one gauge is unknown. " : "") +
      "Subtracting them does not establish a pressure drop across the component during a single operating event.",
    nextChecks: ["Obtain simultaneous endpoint readings across the component at the same applied load, flow or command, with both gauges on a common documented reference or an approved differential measurement."],
  };
  const remoteSpan = /\b(?:tap|port|pickup) near\b/.test(report) &&
    /\b(?:another|second|far) (?:tap|port|pickup) past\b/.test(report) &&
    /\b(?:after|beyond) (?:a|the) [a-z-]+(?: [a-z-]+){0,2} and (?:several|multiple|another|additional)\b/.test(report);
  const declaredInterveningPath = /\b(?:taps|ports|pickups|span|sampled path) (?:include|cover|span|bracket|run across)\b[^.;]+\b(?:as well as|in addition to|plus)\b/.test(report);
  const multipleElements = /\b(?:taps|ports|pickups|span|sampled path) (?:include|cover|span|bracket|cross)\b[^.;]+\band\b/.test(report);
  const wholeSpan = /\b(?:readings|taps|gauges|measurements) span (?:all|multiple|several) (?:the )?(?:hardware|components|sections) between\b/.test(report);
  if (remoteSpan || declaredInterveningPath || multipleElements || wholeSpan) return {
    title: "The remote tap pair spans multiple possible losses",
    detail: "The measurements include intervening components and routing. Even comparable endpoint readings describe the whole sampled span and cannot assign its loss to one component.",
    nextChecks: ["Measure immediately upstream and downstream of the target component on the same stable run with a common pressure reference, or account for intervening spans with separately bounded measurements."],
  };
  const labelled = [...report.matchAll(labelledPoint)];
  const directed = [...report.matchAll(directedPoint)];
  const ordered = [...report.matchAll(orderedPoint)];
  const upstreamDirected = directed.find(point => point[1] === "upstream");
  const downstreamDirected = directed.find(point => point[1] === "downstream");
  const postfix = [...report.matchAll(valueThenEndpoint)];
  const beforeValue = postfix.find(point => /^(?:before|upstream of)$/.test(point[4]));
  const afterValue = postfix.find(point => /^(?:after|downstream of)$/.test(point[4]));
  const postfixPair = postfix.length === 2 && immediatePair.test(report) && beforeValue && afterValue &&
    (beforeValue[5] === afterValue[5] || beforeValue[5] === "it" || afterValue[5] === "it");
  const valueRoles = [...report.matchAll(valueAtRole)];
  const upstreamValue = valueRoles.find(point => point[4] === "upstream");
  const downstreamValue = valueRoles.find(point => point[4] === "downstream");
  const localTopology = projected || (immediatePair.test(report) || /\b(?:adjacent|(?:immediately|directly) (?:upstream|downstream|bracket\w*)|(?:either|both) faces?)\b/.test(report));
  const localDirected = localTopology && directed.length === 2 && upstreamDirected && downstreamDirected;
  const localValueRoles = localTopology && valueRoles.length === 2 && upstreamValue && downstreamValue &&
    (/\bbracket\w*\b/.test(report) || valueRoles.every(reading => /\b(?:tap|port|pickup|gauge|side)$/.test(reading[0])));
  const clauses = projected ? stationClauses(report) : report.split(/(?<=[.;])\s+/);
  const roleReading = (side: "upstream" | "downstream") => bindPhysicalMeasurements(
    clauses, side + "(?: (?:[a-z-]+ ){0,3}(?:tap|port|pickup|gauge|side|station)| (?:pressure|reading))?", "pressure",
  );
  const upstreamClaims = roleReading("upstream");
  const downstreamClaims = roleReading("downstream");
  const roleUpstream = upstreamClaims.filter(reading => reading.kind === "OBSERVED");
  const roleDownstream = downstreamClaims.filter(reading => reading.kind === "OBSERVED");
  const sharedOperand = roleUpstream.some(up => roleDownstream.some(down => up.origin === down.origin));
  const missingSide = (side: "upstream" | "downstream", observedCount: number, oppositeCount: number) => {
    if (observedCount === 1) return [];
    if (observedCount > 1) return [`The record gives multiple ${side} pressure readings without selecting one for the matched test.`];
    const stationRecords = clauses.filter(clause => new RegExp(String.raw`\b${side}\b`).test(clause));
    const rated = stationRecords.some(clause => /\b(?:rating|rated|nameplate|nominal|service limit|gauge capacity)\b/.test(clause));
    const wrongDimension = stationRecords.find(clause =>
      /\b(?:thermometer|temperature|voltage|current|flow meter|speed sensor|tachometer)\b|(?:°\s*[cf]|\d\s*(?:volts?|amps?|rpm)\b)/.test(clause));
    const missing = stationRecords.some(clause => /\b(?:no [^.;]{0,35}pressure (?:reading|measurement)|pressure (?:was |is )?not (?:measured|recorded)|(?:omitted|missing|unrecorded) pressure)\b/.test(clause));
    const evidence = rated ? `The ${side} rating is a specification, not a pressure measurement.` :
      wrongDimension ? `The ${side} record reports ${/\b(?:thermometer|temperature)\b|°\s*[cf]/.test(wrongDimension) ? "temperature" : "a different physical quantity"}, not pressure.` : undefined;
    return evidence || missing || oppositeCount > 1 ? [evidence, `A measured ${side} pressure is missing.`].filter(Boolean) : [];
  };
  const issues = [
    ...missingSide("upstream", roleUpstream.length, roleDownstream.length),
    ...missingSide("downstream", roleDownstream.length, roleUpstream.length),
  ];
  if (localTopology && (sharedOperand || issues.length || (upstreamClaims.length && roleUpstream.length !== 1) ||
      (downstreamClaims.length && roleDownstream.length !== 1))) return {
    title: "Resolve the endpoint measurement roles",
    detail: "The report does not bind one unambiguous observed reading to each reported tap. " +
      (sharedOperand ? "The same numerical occurrence cannot supply both endpoint pressures. " : "") +
      (issues.length ? issues.join(" ") : "A rating, hypothetical value or unresolved duplicate cannot establish that tap's pressure."),
    nextChecks: [
      ...(!roleUpstream.length ? ["Obtain an observed upstream pressure."] : []),
      ...(!roleDownstream.length ? ["Obtain an observed downstream pressure."] : []),
      "Identify one observed pressure at each tap during the same test and record the common pressure reference before subtracting upstream minus downstream.",
    ],
  };
  const compositionalPair = localTopology && (projected || /\bbracket\w*\b/.test(report)) &&
    roleUpstream.length === 1 && roleDownstream.length === 1;
  const orderedUpstream = ordered.filter(point => /^(?:ahead of|upstream of|before)$/.test(point[1]) &&
    /^(?:just|immediately|directly) /.test(point[0]));
  const orderedDownstream = ordered.filter(point => /^(?:after|downstream of)$/.test(point[1]) &&
    /^(?:just|immediately|directly) /.test(point[0]));
  const orderedPairs = orderedUpstream.flatMap(up =>
    orderedDownstream.flatMap(down =>
      up[2] === down[2] || up[2].endsWith(" " + down[2]) || down[2].endsWith(" " + up[2])
        ? [[up, down] as const] : [],
    ),
  );
  const labelUpstream = labelled.find(point => /^(?:before|upstream of)$/.test(point[1]));
  const labelDownstream = labelled.find(point => /^(?:after|downstream of)$/.test(point[1]));
  const labelledPair = labelled.length === 2 && labelUpstream && labelDownstream &&
    (labelUpstream[2] !== "it" || labelDownstream[2] !== "it") &&
    (labelUpstream[2] === "it" || labelDownstream[2] === "it" || labelUpstream[2] === labelDownstream[2]) &&
    /\b(?:just|immediately|directly) (?:before and after|upstream and downstream)\b/.test(report);
  const bounded = compositionalPair || localDirected || localValueRoles || postfixPair || labelledPair || orderedPairs.length === 1;
  // A setup report can establish a valid measurement span while lacking the measurements themselves.
  if (!bounded && localTopology && states.some(state => state.upstream) && states.some(state => state.downstream) &&
      !new RegExp(quantity).test(report) && !adverseSetup.test(report)) {
    const hasEvent = !differentEvent.test(report) && states.some(state => state.matchedEvent);
    const hasReference = !sharedZeroMissing && !missingReference && states.some(state => state.matchedReference);
    return {
      title: "The pressure span is identified, but the readings are missing",
      detail: "The reported stations bracket the section. The actual signed pressures at both stations, or a measured differential across them, are needed to quantify its loss.",
      nextChecks: [
        "Obtain the pressure values and units at the two documented stations.",
        ...(!hasEvent ? ["Link the two readings to the same operating event and flow or load state."] : []),
        ...(!hasReference ? ["Verify a common gauge reference or use a direct differential measurement."] : []),
      ],
    };
  }
  if ((!bounded && !ordered.length) || differentEvent.test(report) || adverseSetup.test(report) || unclear.test(report) || /\btotal pressure\b/.test(report)) return;
  const linkedEvent = !differentEvent.test(report) && (sameEvent.test(report) ||
    states.some(state => state.matchedEvent || state.matchedOperatingState));
  if (!bounded) return;
  if (/\b(?:not|never|no) (?:measured|simultaneous\w*|synchroni[sz]ed|adjacent|directly|immediately|common|matched)\b/.test(report)) return;
  const target = /\b(?:assign|attribute) (?:the |this )?(?:drop|loss) to (?:the )?([a-z-]+(?: [a-z-]+){0,3}?)\s*(?:alone|only|\?)/.exec(question)?.[1];
  if (target && !report.includes(target)) return;
  const downstream = localDirected ? downstreamDirected! : labelledPair ? labelDownstream! : orderedPairs[0]?.[1];
  const upstream = localDirected ? upstreamDirected! : labelledPair ? labelUpstream! : orderedPairs[0]?.[0];
  const offset = localDirected ? 2 : 3;
  const [high, low] = compositionalPair
    ? [roleUpstream[0], roleDownstream[0]].map(reading => ({ reading, reference: reading.reference, label: undefined }))
    : localValueRoles
      ? [upstreamValue!, downstreamValue!].map(point => projectedTap(point, 1))
      : postfixPair
        ? [beforeValue!, afterValue!].map(point => projectedTap(point, 1))
        : [upstream!, downstream!].map(point => projectedTap(point, offset, offset === 3 ? point[2] : undefined));
  const reference = high.reference;
  const sameReadout = !localDirected && ordered.length >= 3 && (reference ?? low.reference) === "gauge" &&
    !/\babsolute\b/.test(report) && /\ball at the same (?:speed|flow|load|setting)\b/.test(report);
  const sharedAmbientReference = !/\b(?:not|never) (?:both |the two )?(?:gauges|taps|sensors) (?:were )?(?:zeroed|referenced)\b/.test(report) && /\b(?:both|the two) (?:gauges|taps|sensors) (?:referenc\w*|(?:were )?zeroed (?:against|to)) (?:the )?(?:same )?(?:room air|atmosphere|ambient pressure|zero)\b/.test(report);
  const sharedReference = !states.some(state => state.disputedReference) && !(reference && low.reference && reference !== low.reference) &&
    !(sharedAmbientReference && (reference === "absolute" || low.reference === "absolute")) &&
    (sameReference.test(report) || states.some(state => state.matchedReference) || sharedAmbientReference || sameReadout || (reference && reference === low.reference));
  if (!linkedEvent || !sharedReference) return {
    title: "A localized pressure drop needs a matched tap pair",
    detail: "The reported endpoint readings do not establish a drop across the segment. " +
      (!linkedEvent ? "The record must link both readings to the same operating event under the same load or flow. " : "") +
      (!sharedReference ? "The record must confirm a common gauge zero or pressure reference." : ""),
    nextChecks: ["Document both pressure readings simultaneously in the original operating state using a common reference, or use a directly referenced differential reading."],
  };
  const readings = [high.reading, low.reading];
  const requested = /\b(?:in|as|using) (kpa|pa|mpa|psi|bar|pascals?|kilopascals?)\b/.exec(question)?.[1];
  const targetUnit = requested && pressureUnit[(requested === "psi" ? requested : requested.replace(/s$/, "")) as keyof typeof pressureUnit];
  const drop = calculateEngineering("difference", readings, targetUnit || ((compositionalPair || localDirected || localValueRoles || labelledPair || postfixPair) && readings.every(reading => reading.unit === "kPa") ? "kPa" : "Pa"));
  if (!drop.ok || !Number.isFinite(drop.value)) return;
  // Sign is determined by the physical port roles, never narration order.
  // A rise in static pressure does not establish a reversed flow or a defect.
  if (drop.value <= 0) return {
    title: drop.value === 0 ? "No measured pressure difference across the span" :
      "The downstream pressure is higher than the upstream pressure",
    detail: "Upstream minus downstream is " + drop.value + " " + drop.unit + " across the bracketed section. " +
      (drop.value === 0 ? "The readings are equal." :
        "That is a pressure rise of " + Math.abs(drop.value) + " " + drop.unit + ", not a positive pressure loss.") +
      " This does not establish the flow direction, a restriction or a defective part.",
    nextChecks: ["Confirm the port identities, common zero, operating conditions and actual flow direction before interpreting the signed result."],
  };
  return {
    title: "The measured pressure drop is across the bracketed section",
    detail: `The pressure readings differ by ${drop.value} ${drop.unit} across the adjacent measurement points${localDirected || localValueRoles || postfixPair || compositionalPair ? (target ? " around the " + target : "") : " around the " + (high.label === "it" ? low.label : high.label)}. The sign is upstream minus downstream. This localizes the measured gradient at this operating point. Whether the loss is excessive and what caused it require applicable evidence.`,
    nextChecks: ["Compare with an applicable pressure-loss reference for the same path and operating point before identifying a restriction or failed part."],
  };
}

/** Localize a measured air-pressure difference to its sampled span. */
export function spatialPressure(turns: readonly string[]) {
  if (!turns.length || turns.length > 8 || turns.join(" ").length > 2800) return;
  const latest = turns.at(-1)!;
  if (/\b(?:safe|drive|repair|replace|remove|bypass|part number|convert)\b/i.test(latest)) return;
  const question = locatedWorkshopReport(latest).filter(clause => clause.role === "question").map(clause => clause.text).join(" ");
  const delta = pressureDifference(question);
  if (!objective.test(question) && !delta) return;
  if (/\b(?:downstream minus upstream|outlet minus inlet)\b/.test(question) || (!delta && /\b(?:calculate|how much pressure)\b/.test(question))) return;
  const reports = turns.flatMap(turn => locatedWorkshopReport(turn).filter(clause => clause.role === "observation").map(clause => clause.text));
  const distributed = measuredSpan(reports.join(". "), question);
  if (distributed) return distributed;
  // Retry only an unrecognized topology, never override a withheld
  // finding. Re-run all event, unit, reference and scope guards.
  const report = reports.join(". ");
  const legacyPair = reports.some(clause => airPath.test(clause) && pressure.test(clause) && measured.test(clause) &&
    [...clause.matchAll(pointReading)].length === 2);
  if (delta && !legacyPair && !remotePair.test(report) && !adverseSetup.test(report) &&
      !/\b(?:not|never|without|no) (?:adjacent|direct|matched|simultaneous|synchronized|common|shared|steady)\b/.test(report)) {
    const stations = projectStations(report);
    const directionalSpan = /\b(?:(?:immediately|directly|just|right) (?:before|after|upstream|downstream|on either side|at (?:the )?(?:inlet|outlet))|adjacent (?:pressure |static )?(?:points|taps|stations|ports|sensors)|bracket\w*|(?:either|each|both|opposite) sides? of)\b/.test(report) &&
      /\b(?:upstream|inlet)\b/.test(report) && /\b(?:downstream|outlet)\b/.test(report) &&
      !/\b(?:remote|different components|separate sections|far|other side of|intervening|additional|branch|farther|several)\b/.test(report);
    if (stations?.adjacent || (!stations && directionalSpan)) {
      const result = measuredSpan(stations?.report ?? report, question, true);
      if (result) return result;
    }
  }
  const reportedPairs = reports.filter(clause => airPath.test(clause) && pressure.test(clause) && measured.test(clause));
  if (reportedPairs.length !== 1) return;
  const [pair] = reportedPairs;
  const local = immediatePair.test(pair);
  const remote = remotePair.test(pair);
  if (remote && !local) return {
    title: "Remote taps span more than one possible source of pressure loss",
    detail: "The reported tap locations cover a length of the duct. Their difference cannot identify where in that span pressure is lost or assign the loss to one component.",
    nextChecks: matchedChecks,
  };
  const incompatibleSetup = (clause: string) => adverseSetup.test(clause) || differentEvent.test(clause);
  if (!local || remote || unclear.test(pair) || incompatibleSetup(pair) ||
      reports.some(clause => airPath.test(clause) && incompatibleSetup(clause)) ||
      !(sameEvent.test(pair) || stableFlow.test(pair)) || !reportsPositivePressureDrop(pair)) return {
    title: "A localized pressure drop needs a matched tap pair",
    detail: "The report does not establish a comparable upstream and downstream pressure drop across the same section. Tap position, comparable pressure reference and type, and the operating point matter.",
    nextChecks: matchedChecks,
  };
  return {
    title: "The measured pressure drop is across the bracketed duct section",
    detail: "The reported readings support a pressure loss between these adjacent taps at the measured condition. Its magnitude alone cannot distinguish expected loss, a restriction, or another change in that span.",
    nextChecks: ["Compare the measured loss with applicable evidence at the same airflow and see whether immediately adjacent sections show comparable loss."],
  };
}
