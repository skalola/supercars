import { locatedWorkshopReport } from "./workshop-report";

const airPath = /\b(?:air (?:path|duct|stream)|airflow|duct(?:ing)?|plenum|ventilation)\b/;
const objective = /\b(?:bracket\w*|locali[sz]\w*|isolat\w*|restrict\w*|block\w*|pressure loss|pressure drop|where|which (?:part|section)|what (?:does|can))\b/;
const measured = /\b(?:measur\w*|record\w*|read\w*|observ\w*|logged|shown|showed)\b/;
const pressure = /\b(?:static pressure|differential pressure|pressure (?:drop|difference|readings?|taps?))\b|\b(?:pa|kpa|mbar|in\.?\s*w\.?\s*c\.?)\b/;
const immediatePair = /\b(?:immediately|directly|just) (?:upstream and downstream|before and after|on (?:both|either) sides?) (?:of )?(?:the |a )?[\w-]+/;
const remotePair = /\b(?:far (?:upstream|downstream)|remote|across (?:the )?(?:entire|whole) (?:duct|system|air path)|between (?:the )?(?:duct )?inlet and outlet|(?:several|multiple) (?:sections|branches|fittings|components) (?:between|apart))\b/;
const sameEvent = /\b(?:simultaneously|concurrent(?:ly)?|at the same time|time[- ]aligned|same (?:capture|run|test|operating point)|differential (?:gauge|manometer|transducer))\b/;
const differentEvent = /\b(?:separately|different (?:flows?|(?:fan|blower) speeds?|settings?|runs?|loads?|times?)|changed (?:the )?(?:fan|blower|load|flow|speed|setting)|(?:later|afterward|afterwards)|(?:sequential|successive) readings)\b/;
const stableFlow = /\b(?:steady|stable|constant|fixed|unchanged|same|matched) (?:air)?(?:flow|flow rate|blower speed|fan speed|operating conditions?|load)\b/;
const adverseSetup = /\b(?:different (?:references?|datums?|pressure types?)|(?:static (?:and|versus) total|total (?:and|versus) static) pressure|revers(?:e|ed|ing) (?:air)?flow|(?:fan|blower) (?:between|inside)|(?:branch|leak|fan|blower) between (?:the )?taps)\b/;
const positiveDrop = /\b(?:measur\w*|record\w*|read\w*|observ\w*|logged|showed)\b[^;!?]{0,75}?(?<![-\d.])(?:[1-9]\d*(?:\.\d+)?|0\.\d*[1-9]\d*)\s*(?:pa|kpa|mbar|in\.?\s*w\.?\s*c\.?)\b[^;!?]{0,20}\b(?:drop|loss)\b/;
const unclear = /\b(?:not measured|not recorded|hypothetical|estimated|assumed|expected|might be|rated|should be|no (?:pressure )?(?:drop|loss)|negative (?:drop|loss))\b/;
const pointReading = /(-?\d+(?:\.\d+)?)\s*(pa|kpa|mbar|in\.?\s*w\.?\s*c\.?)\s+(upstream|downstream)\b/g;
const sameReference = /\b(?:same|common|shared) (?:pressure )?(?:reference|datum)\b/;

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

/** Localize a measured air-pressure difference to its sampled span. */
export function spatialPressure(turns: readonly string[]) {
  if (!turns.length || turns.length > 8 || turns.join(" ").length > 2800) return;
  const latest = turns.at(-1)!;
  if (/\b(?:safe|drive|repair|replace|remove|bypass|part number|calculate|convert|how much pressure)\b/i.test(latest)) return;
  const question = locatedWorkshopReport(latest).filter(clause => clause.role === "question").map(clause => clause.text).join(" ");
  if (!objective.test(question)) return;
  const reports = turns.flatMap(turn => locatedWorkshopReport(turn).filter(clause => clause.role === "observation").map(clause => clause.text));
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
