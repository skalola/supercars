import { labeledWorkshopReading } from "./labeled-workshop-reading";

const shaft = "(?:prop(?:eller)?[ -]?shaft|drive[ -]?shaft)";
const shaftRpm = labeledWorkshopReading(`${shaft}(?: speed)?`, "rpm");
const peakHz = labeledWorkshopReading("(?:vibration )?(?:frequency|peak)", "hz");
const asksOrder = new RegExp(`^(?:how many (?:vibration )?cycles (?:is that |are there )?per ${shaft} revolution|what (?:is|was) (?:the )?(?:${shaft} )?vibration order)\\?$`);

// The operation has two independent operands: shaft speed from the observation
// and events per revolution from the question. Never infer order from RPM.
function asksFirstOrderHz(question: string) {
  const context = /\b(?:at |for |corresponds? to |with )?(?:one (?:vibration )?(?:pulse|event|cycle) per (?:(?:prop(?:eller)?|drive)?shaft )?revolution|first[- ]order|once[- ]per[- ]revolution)\b/;
  const scope = context.exec(question);
  if (!scope) return false;
  const ask = question.replace(scope[0], "").replace(/^,\s*|,?\s+(?=\?)/g, "").replace(/\s+/g, " ").trim();
  return /^what (?:is (?:the )?)?(?:expected )?frequency(?: in hz)?(?: (?:would|should) (?:i|we|you) expect(?: in hz)?)?\?$/.test(ask);
}

export function shaftVibrationOrder(report: string, question: string) {
  if (asksFirstOrderHz(question) || /^(?:one (?:pulse|cycle|event) per revolution of (?:that|the) shaft would show up at what frequency|what (?:is|would be) the (?:first[- ]order|once[- ]per[- ]revolution) (?:shaft )?frequency)\?$/.test(question)) {
    const speed = shaftRpm(report.replace(/^at the vibration peak[,]? /, "").replace(/ (?:was doing|(?:is|was) spinning at) /, " is "));
    if (!speed || speed.value <= 0) return;
    const frequency = Number((speed.value / 60).toPrecision(10));
    return { title: `${frequency} Hz at first order`, detail: `One event per shaft revolution at ${speed.value} rpm gives ${speed.value} / 60 = ${frequency} cycles per second. This predicts a frequency, without identifying its cause.` };
  }
  if (!asksOrder.test(question)) return;
  let rpm: number | undefined, hz: number | undefined;
  for (const field of report.split(/\.\s+|;\s*| and /)) {
    const clause = field.replace(/^(?:on a steady run|at steady speed),? /, "");
    const speed = shaftRpm(clause);
    const peak = peakHz(clause.replace(/^(?:my|our|the) (?:vibration )?(?:analy[sz]er|meter) (?:shows|reads) (?:a )?/, ""));
    if (speed && rpm === undefined && speed.value > 0) rpm = speed.value;
    else if (peak && hz === undefined && peak.value > 0) hz = peak.value;
    else return;
  }
  if (!rpm || !hz) return;
  const order = Number((hz / (rpm / 60)).toPrecision(10));
  return { title: `${order} ${order === 1 ? "cycle" : "cycles"} per shaft revolution`,
    detail: `At ${rpm} rpm the shaft makes ${Number((rpm / 60).toPrecision(10))} revolutions per second. Dividing the ${hz} Hz peak by that speed gives vibration order ${order}. This identifies a frequency relationship only.` };
}
