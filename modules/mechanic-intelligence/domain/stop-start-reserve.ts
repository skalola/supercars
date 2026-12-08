import type { ConsumerGuidance } from "./consumer-guidance";
import { asPressure, pressureAmount, pressureText, pressureUnit } from "./line-pressure-observations";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { logTimePattern, readLogTime } from "./sampling-window";

const sources = [
  { label: "GM auto-stop accumulator diagnostic example", href: transmissionServiceEvidence.stopStartReserve.source.url },
  { label: "Audi accumulator and auxiliary-pump configurations", href: "https://static.nhtsa.gov/odi/tsbs/2018/MC-10149156-9999.pdf#page=29" },
];
function reply(title: string, detail: string, question?: string): ConsumerGuidance {
  return { title, detail, question, urgency: "UNDETERMINED", sources };
}

const accumulatorDesign = /^(?:(?:this|the|my) )?(?:stop[- /]start|start[- /]stop) (?:transmission|automatic) (?:uses (?:an? |the ))?(?:hydraulic )?accumulator$/i;
const accumulatorReply = /^it (?:uses|has) (?:an? |the )(?:hydraulic )?accumulator$/i;
const pumpDesign = /^(?:(?:(?:this|the|my) )?(?:stop[- /]start|start[- /]stop) transmission|it) uses an? (?:auxiliary electric|electric auxiliary|auxiliary|electric) pump instead of an accumulator$/i;
const symptom = /\b(?:transmission|gearbox|automatic|drive|gear)\b/i;
const restart = /\b(?:stop[- /]start|start[- /]stop|auto[- ]stop|engine restarts?|restarts? at (?:a |the )?(?:light|stop))\b/i;
const comparison = /^(?:(?:did|does) (?:the |my )?(?:accumulator |engine-off )?(?:reserve|pressure) (?:meet (?:the )?(?:spec(?:ification)?|minimum)|hold)|(?:was|is) (?:the )?(?:engine-off |accumulator )?(?:reserve|pressure) (?:adequate|within spec|high enough)|did (?:it|the accumulator) (?:hold|retain) (?:enough )?pressure)\?$/i;
const linked = /^(?:for|during|on) (?:that|the) same (?:auto[- ]?stop|stop|engine[- ]off interval)[,:]?\s+/i;
const duration = `(${logTimePattern})`;
const quantity = String.raw`${pressureAmount}\s*${pressureUnit}`;
const off = "(?:engine[- ]off|with the engine (?:still )?off|into (?:the )?auto[- ]?stop)";
const pointReading = new RegExp(String.raw`^at ${duration} ${off},? (?:the )?accumulator (?:port )?(?:gauge|transducer|pressure sensor) (?:read|reads|showed|measured) ${quantity}$`, "i");
const readingFirst = new RegExp(String.raw`^(?:the )?accumulator (?:port )?(?:gauge|transducer|pressure sensor) (?:read|reads|showed|measured) ${quantity} at ${duration} ${off}$`, "i");
const traceReading = new RegExp(String.raw`^(?:the )?lowest (?:measured |recorded )?accumulator pressure (?:over|during) the (?:full|entire) ${duration} engine stop (?:was|measured) ${quantity}$`, "i");
const pointMinimum = new RegExp(String.raw`^(?:the )?accumulator minimum at ${duration} ${off} (?:is|was) ${quantity}$`, "i");
const intervalMinimum = new RegExp(String.raw`^(?:the )?accumulator minimum throughout the ${duration} engine stop (?:is|was) ${quantity}$`, "i");
const elsewhere = new RegExp(String.raw`^(?:after (?:the )?restart|before (?:the )?auto[- ]?stop|at ${logTimePattern} ${off}),? (?:the )?(?:accumulator|main[- ]line|clutch) (?:gauge|pressure command|pressure target) (?:read|was|showed) ${quantity}$`, "i");

type Value = { seconds: number; pressure: ReturnType<typeof asPressure>; interval: boolean };
type Capture = { readings: Value[]; minimum?: Value; other: boolean };

function addField(capture: Capture, field: string) {
  if (accumulatorDesign.test(field) || accumulatorReply.test(field)) return true;
  const reversed = readingFirst.exec(field);
  if (reversed) field = `At ${reversed[3]} engine-off the accumulator gauge read ${reversed[1]} ${reversed[2]}`;
  for (const [pattern, limit, interval] of [
    [pointReading, false, false], [traceReading, false, true], [pointMinimum, true, false], [intervalMinimum, true, true],
  ] as const) {
    const match = pattern.exec(field);
    if (!match) continue;
    const seconds = readLogTime(match[1])?.seconds;
    const pressure = asPressure(match[2], match[3]);
    if (seconds === undefined || ((limit || interval) && seconds === 0) || !Number.isFinite(pressure.kPa) || match[3] === "mPa") return false;
    const value = { seconds, pressure, interval };
    if (limit) {
      if (capture.minimum || pressure.kPa <= 0) return false;
      capture.minimum = value;
    } else {
      if (capture.readings.some(point => point.interval === interval && point.seconds === seconds)) return false;
      capture.readings.push(value);
    }
    return true;
  }
  if (!elsewhere.test(field)) return false;
  capture.other = true;
  return true;
}

function compare(capture: Capture) {
  const { minimum, readings } = capture;
  if (!minimum) return reply("Check the engine-off reserve specification",
    "The required pressure and test duration depend on the transmission and its starting conditions.",
    "What minimum pressure does the service procedure specify, and is it required at one instant or throughout the stop?");
  const when = minimum.interval ? `throughout the ${minimum.seconds}-second engine stop` : `at ${minimum.seconds} seconds with the engine off`;
  const ask = minimum.interval ? "What was the lowest measured accumulator pressure over that entire engine-off interval?"
    : `What did the accumulator gauge or measured pressure channel read ${when}, before restart?`;
  const detail = capture.other ? "The supplied reading describes another phase, circuit or commanded value." : "The supplied readings do not cover the required engine-off test point.";
  // A low point disproves an interval minimum. A passing point alone cannot verify the interval.
  const trace = readings.find(value => value.interval && value.seconds === minimum.seconds);
  const points = readings.filter(value => !value.interval && value.seconds <= minimum.seconds);
  if (trace && points.some(value => value.pressure.kPa < trace.pressure.kPa)) return reply("Confirm the pressure trace",
    "An individual reading is below the reported minimum of the same trace.", "Which readings and trace minimum belong to the same engine stop?");
  const atTime = points.find(point => point.seconds === minimum.seconds);
  const failure = points.find(point => point.pressure.kPa < minimum.pressure.kPa);
  const evidence = minimum.interval ? trace ?? failure : atTime;
  if (!evidence) return reply("Check pressure during the engine stop", detail + ` The supplied minimum is ${pressureText(minimum.pressure)} ${when}.`, ask);
  const measured = evidence.interval ? `The lowest measured pressure over ${evidence.seconds} seconds was` : `At ${evidence.seconds} seconds the accumulator measured`;
  const low = evidence.pressure.kPa < minimum.pressure.kPa;
  return reply(low ? "Engine-off reserve pressure is below the supplied minimum" : "Engine-off reserve pressure meets the supplied minimum",
    `${measured} ${pressureText(evidence.pressure)}. The procedure calls for at least ${pressureText(minimum.pressure)} ${when}. ${low
      ? "Check initial charge and pressure retention before attributing the shortfall to a component."
      : "This establishes the stated pressure condition. Available oil volume and engagement on restart still need separate evidence."}`);
}

export function stopStartReserveInquiry(report: string, question: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  if (updates.length > 1 && !linked.test(updates[updates.length - 1].trim())) return;
  if (!symptom.test(report) || !restart.test(report + " " + question)) return;
  const fields = report.split(/\.\s+|;\s*/);
  const initialContext = fields.some(field => accumulatorDesign.test(field));
  const delay = /\b(?:hesitat\w*|delay\w*|takes .* to engage|slow to engage)\b/i.test(report);
  const diagnostic = /^(?:what should (?:i|we) check(?: next)?|could it be losing pressure during auto-stop)\?$/i.test(question);
  const engagement = /^(?:does (?:that|this) (?:prove|confirm) (?:the next engagement is good|normal engagement|enough stored (?:fluid|oil) volume))\?$/i.test(question);
  if (!comparison.test(question) && !(diagnostic && (delay || initialContext)) && !(engagement && initialContext)) return;
  const capture: Capture = { readings: [], other: false };
  let accumulator = initialContext;
  let pump = fields.some(field => pumpDesign.test(field));
  let valid = !initialContext || fields.every(field => addField(capture, field));
  for (const raw of updates) {
    const update = raw.trim().replace(/[.!]$/, "");
    const parts = update.replace(linked, "").split(/\.\s+|;\s*/);
    const confirms = parts.some(field => accumulatorDesign.test(field) || accumulatorReply.test(field));
    pump ||= parts.some(field => pumpDesign.test(field));
    if (accumulator && !linked.test(update)) valid = false;
    accumulator ||= confirms;
    if (accumulator) valid &&= parts.every(field => addField(capture, field));
  }
  if (pump && !accumulator) return reply("Check auxiliary pump delivery during auto-stop",
    "For the reported pump-equipped transmission, compare the pump command and measured hydraulic response during the stop and restart with its service procedure.");
  if (!accumulator || pump) return reply("Identify how the transmission supplies pressure at restart",
    "Delayed engagement after an auto-stop can have several causes. Some transmissions store oil in an accumulator and others use an auxiliary pump.",
    "Which transmission is fitted, and what did the shop record during the engine-off interval?");
  if (engagement) return reply("Pressure alone cannot verify the next engagement",
    "The pressure record describes the hydraulic circuit. Available oil volume, release on restart and the actual time to engage require separate evidence.");
  if (!valid) return reply("Match the reserve readings to one engine stop", "The report does not identify one consistent reserve test under the prescribed conditions.",
    "What was the measured accumulator pressure and its required minimum for the same engine-off interval?");
  if (diagnostic && !capture.minimum && !capture.readings.length) return reply("Check the accumulator pressure during the stop",
    "The reported transmission uses an accumulator. Pressure recovered after restart can hide a loss while the engine was off.",
    "What did the accumulator pressure channel read during the auto-stop, at what elapsed time, and what minimum does this procedure require?");
  return compare(capture);
}
