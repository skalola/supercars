import { voltagePattern, voltsFromReading } from "./voltage-reading";

// Isolate exactly one quantity. Its surrounding words still have to identify
// the endpoints or the mass role, regardless of which side of the verb it is on.
function quantityClause(line: string, pattern: RegExp) {
  const readings = [...line.matchAll(pattern)];
  if (readings.length !== 1) return;
  const { 0: raw, index } = readings[0];
  return { raw, frame: line.slice(0, index) + "@" + line.slice(index + raw.length) };
}

// Only a field consisting of one label and one measured value qualifies.
// This rejects ranges and alternatives instead of picking the first number.
function quantityLabel(frame: string) {
  return /^(.+?)(?:\s+|\s*[:=]\s*)@$/.exec(frame)?.[1];
}

const meterHeading = /\b(?:meter|dmm|multimeter) (?:log|snapshot|readings)\s*:/i;
export const recoveryHeader = /^(?:(?:air con(?:ditioning)?|a\/?c) (?:service ticket|ticket|recovery (?:sheet|record))|refrigerant recovery (?:sheet|record))(?:\s*:\s*| says\s+)/i;
const meterRecord = new RegExp("^(?:(same instant|simultaneous|same time),? )?" + meterHeading.source + "\\s*(.+)$", "i");
const meterSentence = new RegExp(meterHeading.source + "[^?!\\n]*?(?=\\.(?:\\s|$)|[?!\\n]|$)", "gi");
export function preserveMeterRecord(inquiry: string) {
  return inquiry.replace(meterSentence, log => log.replace(/;/g, ", "));
}
export function mayContainMeasurementRecord(inquiry: string) {
  return /batt(?:ery)? (?:posts|terminals)|at (?:the )?batt(?:ery)?\b|refrigerant/i.test(inquiry) || meterHeading.test(inquiry) || recoveryHeader.test(inquiry);
}

const device = "(motor|blower|pump|fan|starter)";
const actor = "(?:i|we|the technician|the shop)";
const observed = `(?:${actor} (?:got|read|measured|recorded|lost)|(?:drops?|dropped|reads?|measured|was|is))`;
const namedThenValue = new RegExp("^(.+?)[, ]+" + observed + " @$");
const valueThenNamed = new RegExp("^" + actor + " (?:got|read|measured|recorded|lost) @ (.+)$");
const source = /^(?:across )?(?:the )?battery (?:posts|terminals)$/;
const deviceEnd = new RegExp("^(?:the )?" + device + "(?:'s)? (positive|feed|supply|negative|ground|return)(?: terminal| pin)?$");

function batteryEnd(text: string, side: string) {
  // A bare positive/negative post is interpreted in the record that also
  // requires an explicit battery-post voltage.
  return new RegExp("^(?:the )?(?:battery " + side + "(?: post| terminal)?|" + side + " (?:battery )?(?:post|terminal))$").test(text);
}

type PathReading = { role: "feed" | "return"; device: string; volts: number };
type MeterReading = { role: "source"; volts: number } | { role: "feed" | "return"; volts: number; device?: string };
export function circuitReading(line: string): PathReading | { role: "source"; volts: number } | undefined {
  const sample = quantityClause(line, voltagePattern);
  if (!sample || /^[+-]/.test(sample.raw)) return;
  const location = namedThenValue.exec(sample.frame)?.[1] ?? valueThenNamed.exec(sample.frame)?.[1];
  if (!location) return;
  const volts = voltsFromReading(sample.raw);
  if (!Number.isFinite(volts)) return;
  if (source.test(location)) {
    // A loss measured at a battery connection is not battery supply voltage.
    if (/\b(?:drops?|dropped|lost)\b/.test(sample.frame)) return;
    return { role: "source", volts };
  }
  const pair = location.replace(/^from /, "").split(/ (?:back )?to /);
  if (pair.length !== 2) return;
  const [start, end] = pair;
  const loadFeed = deviceEnd.exec(end);
  if (loadFeed && /^(?:positive|feed|supply)$/.test(loadFeed[2]) && batteryEnd(start, "positive")) {
    return { role: "feed", device: loadFeed[1], volts };
  }
  const loadReturn = deviceEnd.exec(start);
  if (loadReturn && /^(?:negative|ground|return)$/.test(loadReturn[2]) && batteryEnd(end, "negative")) {
    return { role: "return", device: loadReturn[1], volts };
  }
}

// Normalize notation only inside a labeled meter log. Keep the sign on a
// numerical reading separate from a polarity mark attached to an endpoint.
export function meterLog(line: string) {
  const header = meterRecord.exec(line);
  if (!header) return;
  const entries = header[2].split(/,\s*(?=[a-z])/);
  const readings: MeterReading[] = [];
  for (const entry of entries) {
    const sample = quantityClause(entry, voltagePattern);
    if (!sample || /^[+-]/.test(sample.raw)) return;
    const label = quantityLabel(sample.frame);
    if (!label) return;
    const volts = voltsFromReading(sample.raw);
    if (!Number.isFinite(volts)) return;
    if (label === "battery" || label === "battery voltage") {
      readings.push({ role: "source", volts });
      continue;
    }
    const cable = /^(positive|feed|supply|ground|return|negative)(?:[- ]side)? (?:cable |path )?(?:drop|loss)$/.exec(label);
    if (cable) {
      readings.push({ role: /^(?:positive|feed|supply)$/.test(cable[1]) ? "feed" : "return", volts });
      continue;
    }
    const endpoints = label
      .replace(/\s*(?:->|→)\s*/g, " to ")
      .replace(/\bbatt(?= posts?\b| terminals?\b)/g, "battery")
      .replace(/\bb([+-])(?= (?:post|terminal)\b)/g, (_, sign) => "battery " + (sign === "+" ? "positive" : "negative"))
      .replace(/\b(motor|blower|pump|fan|starter)\s*(plus|minus|[+-])(?= |$)/g,
        (_, name, sign) => name + (sign === "plus" || sign === "+" ? " positive" : " negative"));
    const reading = circuitReading(endpoints + " measured " + sample.raw);
    if (!reading) return;
    readings.push(reading);
  }
  return { simultaneous: Boolean(header[1]), readings };
}

const massPattern = /(?<![\w.,])[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:kilograms?|kg|grams?|g)\b/g;
const label = /^(?:the )?(?:vehicle |underhood |car's |vehicle's )?(?:a\/c )?(?:sticker|label|decal|charge specification)(?: on the (?:car|vehicle))? (?:calls for|specifies|lists|says) @(?: of refrigerant)?$/;
const recovered = /^(?:after a [\w -]+ complaint,? )?(?:a shop|the shop|we|i|the technician|the (?:service |recovery )?machine) recovered @ of refrigerant(?: from the (?:car|vehicle))?$/;
const weighed = /^the (?:service |recovery )?machine weighed @ of refrigerant from the (?:car|vehicle)$/;

export function refrigerantReading(line: string, ticket = false) {
  const sample = quantityClause(line, massPattern);
  if (!sample || /^[+-]/.test(sample.raw)) return;
  const grams = Number((parseFloat(sample.raw) * (/k/.test(sample.raw) ? 1000 : 1)).toPrecision(10));
  if (!Number.isFinite(grams)) return;
  if (ticket) {
    const field = quantityLabel(sample.frame.replace(/@ of refrigerant$/, "@"));
    if (field && /^(?:factory fill|spec(?:ification)?|specified charge|charge spec)$/.test(field)) return { role: "label" as const, grams };
    if (field && /^recovered(?: refrigerant)? from (?:the )?(?:car|vehicle)$/.test(field)) {
      return { role: field.includes("refrigerant") || sample.frame.endsWith("of refrigerant") ? "recovered" as const : "unidentified" as const, grams };
    }
    const removal = /^(?:we|i|the tech(?:nician)?|the shop) pulled out @( of refrigerant)?(?: from the (?:vehicle|car))?$/.exec(sample.frame);
    if (removal) return { role: removal[1] ? "recovered" as const : "unidentified" as const, grams };
  }
  const removed = /^(?:(?:my|our|the) (?:a\/c|ac|air con) shop|we|the (?:mechanic|shop)) (?:pulled|took) @( of refrigerant)? out of the (?:car|vehicle)$/.exec(sample.frame);
  if (removed) return { role: removed[1] ? "recovered" as const : "unidentified" as const, grams, acShop: /(?:a\/c|ac|air con) shop/.test(sample.frame) };
  if (label.test(sample.frame)) return { role: "label" as const, grams };
  if (recovered.test(sample.frame) || weighed.test(sample.frame)) return { role: "recovered" as const, grams };
}
