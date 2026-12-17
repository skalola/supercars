import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { connector, numeral } from "./measurement-quantity";

const evidence = transmissionServiceEvidence.shaftRatio;
const sources = [{ label: "GM transmission speed signal reference", href: evidence.source.url }];
const ratioName = "(?:(?:observed|measured|actual) )?(?:transmission )?(?:input[- ]to[- ]output )?(?:(?:gear|speed) )?ratio";
const observedQuestion = new RegExp(`^(?:(?:what(?: is|['’]s| was) (?:the |our |my )?|(?:which|what) (?:missing |additional )?(?:reading|measurement)(?: would (?:let|help) (?:you|me|us) determine| is needed to (?:determine|calculate)) (?:the )?)${ratioName}|what ratio (?:do|did) (?:we|i) (?:get|measure))\\?$`);
const comparisonQuestion = /^(?:does (?:this|that|the (?:measured |observed )?ratio) match(?: the commanded gear(?: ratio)?)?|is (?:this|that|the (?:measured |observed )?ratio) (?:within (?:spec|the (?:supplied |specified )?range)|in range))\?$/;
const shaft = String.raw`(?:(?:transmission )?(?:input|output|turbine)(?: shaft)?(?: speed)?|iss|tss|oss|engine(?: speed)?)`;
const rpmUnit = "(?:rpm|rev/min)";
const speed = new RegExp(String.raw`^(?:the )?(${shaft})${connector}(${numeral})\s*${rpmUnit}$`);
const speedFirst = new RegExp(String.raw`^(${numeral})\s*${rpmUnit} (?:at|on) (?:the )?(${shaft})$`);
function shaftReading(clause: string) {
  const named = speed.exec(clause);
  if (named) return { role: shaftRole(named[1]), rpm: readNumber(named[2]) };
  const valueFirst = speedFirst.exec(clause);
  if (valueFirst) return { role: shaftRole(valueFirst[2]), rpm: readNumber(valueFirst[1]) };
}

const interval = String.raw`(?: is| was| of|:)?\s+(${numeral})(?::1)?\s*(?:to|through|-)\s*(${numeral})(?::1)?$`;
const ratioRange = new RegExp(String.raw`^(?:the )?(?:commanded gear ratio range|ratio range for (?:the|this) commanded gear)${interval}`);
const linkedRange = new RegExp(String.raw`^for that commanded gear[,]? (?:the )?ratio range${interval}`);
const sameFrame = /^(?:in |from |on )?(?:the )?same (?:scan frame|snapshot|sample)$|^simultaneous readings$/;
const steadyGear = /^(?:(?:in|holding) (?:a |the )?)?steady gear$|^(?:after (?:the )?shift (?:settled|completed)|shift complete)$/;
const heldAutomatic = /^(?:(?:an?|the) (?:conventional )?(?:automatic(?: transmission)?|transmission) (?:is|was) )?holding (?:a|one|the same|a steady) gear(?: with (?:its|the) (?:torque )?converter (?:unlocked|locked))?$/;
const scanList = /^(?:(?:simultaneous (?:scan |shaft )?(?:speeds|readings)|(?:the )?same (?:scan frame|snapshot|sample))(?::\s*| (?:are|were|shows?|showed) )|(?:my|the) (?:scanner|scan tool) (?:recorded|captured) (?:these )?(?:speeds|readings) together:\s*)(.+)$/;
const changingGear = /^(?:during (?:a|the) shift|mid[- ]shift|shift in progress)$/;

type Facts = {
  input?: number; output?: number; engine?: number; range?: [number, number];
  paired: boolean; steady: boolean; shifting: boolean; apart: boolean; duplicate: boolean;
};

const rpmOnly = new RegExp(String.raw`^(${numeral})\s*${rpmUnit}$`);
const readNumber = (text: string) => Number(text.replaceAll(",", ""));
function shaftRole(label: string): "engine" | "input" | "output" {
  if (label.startsWith("engine")) return "engine";
  return /output|^oss$/.test(label) ? "output" : "input";
}

function parseReport(report: string): Facts | undefined {
  const facts: Facts = { paired: false, steady: false, shifting: false, apart: false, duplicate: false };
  // A list introduced as simultaneous covers only its own scan record. Other
  // sentences can supply gear conditions or specifications, never extra RPMs.
  const statements = report.split(/\.\s+|;\s*/);
  let listedFrame = false;
  for (const statement of statements) {
    // A trailing time qualifier binds both speeds only when the whole
    // statement consists of the two labeled readings.
    const trailing = /^(.+) (?:in|from|on) (?:the )?(same (?:steady )?(?:scan frame|snapshot|sample)|different (?:scan frames|snapshots|samples))$/.exec(statement);
    const pairedReadings = trailing?.[1].split(/,\s*(?:and )?| and /).map(shaftReading);
    const qualifiedPair = pairedReadings?.length === 2 && pairedReadings.every(Boolean);
    if (qualifiedPair && trailing) {
      if (trailing[2].startsWith("different")) facts.apart = true;
      else facts.paired = true;
      if (facts.input !== undefined || facts.output !== undefined || listedFrame) facts.apart = true;
    }
    const body = qualifiedPair && trailing ? trailing[1] : statement;
    const list = scanList.exec(body);
    if (list) {
      if (listedFrame || facts.input !== undefined || facts.output !== undefined) facts.apart = true;
      listedFrame = true;
      facts.paired = true;
    }
    for (const clause of (list?.[1] ?? body).split(/,\s+(?:and )?|:\s+(?=[a-z])| and /)) {
      const reading = shaftReading(clause);
      if (reading) {
        if (listedFrame && !list) facts.apart = true;
        if (facts[reading.role] !== undefined) facts.duplicate = true;
        facts[reading.role] = reading.rpm;
      } else if (list) return;
      else if (sameFrame.test(clause)) facts.paired = true;
      else if (steadyGear.test(clause) || heldAutomatic.test(clause)) facts.steady = true;
      else if (changingGear.test(clause)) facts.shifting = true;
      else if (/^(?:different (?:scan frames|snapshots|samples)|separate readings)$/.test(clause)) facts.apart = true;
      else {
        const bounds = ratioRange.exec(clause);
        if (!bounds) return;
        if (facts.range) facts.duplicate = true;
        facts.range = [readNumber(bounds[1]), readNumber(bounds[2])];
      }
    }
  }
  return facts;
}

function completeSample(facts: Facts, compare: boolean, followUp: string) {
  const update = followUp.toLowerCase().trim().replace(/[.!]$/, "");
  const bounds = compare && !facts.range && linkedRange.exec(update);
  if (bounds) {
    facts.range = [readNumber(bounds[1]), readNumber(bounds[2])];
    return true;
  }
  if (!facts.paired && /^(?:both (?:shaft )?speeds|both readings) were (?:recorded|captured|taken) (?:together|in the same (?:scan frame|snapshot|sample))$/.test(update)) {
    facts.paired = true;
    return true;
  }
  const linked = /^(?:in|from|on) (?:that|the) same (?:scan frame|sample|snapshot), (.+)$/.exec(update);
  const statement = linked?.[1] ?? update;
  if (facts.duplicate || facts.apart || (facts.shifting && facts.steady)) return false;
  if (facts.input === undefined && facts.output === undefined) {
    // With neither shaft known, a single unlabeled RPM is ambiguous.
    const pair = linked && statement.split(/,\s+(?:and )?| and /).map(shaftReading);
    if (pair?.length !== 2) return false;
    const input = pair.find(reading => reading?.role === "input");
    const output = pair.find(reading => reading?.role === "output");
    if (!input || !output) return false;
    facts.input = input.rpm;
    facts.output = output.rpm;
  } else {
    // A direct RPM reply answers the previous request for one channel in the
    // same frame. A labeled reply must identify that missing channel.
    if (facts.input !== undefined && facts.output !== undefined) return false;
    const missing = facts.input === undefined ? "input" : "output";
    const reading = shaftReading(statement);
    if (reading && reading.role !== missing) return false;
    const bare = rpmOnly.exec(statement);
    const rpm = reading?.rpm ?? (bare ? readNumber(bare[1]) : undefined);
    if (rpm === undefined) return false;
    facts[missing] = rpm;
  }
  facts.paired = true;
  return true;
}

function clarify(detail: string, question: string): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: "Confirm the transmission ratio measurement", detail, question, sources };
}

export function transmissionSpeedRatio(report: string, question: string, ...updates: string[]): ConsumerGuidance | undefined {
  const compare = comparisonQuestion.test(question);
  if (!compare && !observedQuestion.test(question)) return;
  let facts = parseReport(report);
  if (!facts || (facts.input === undefined && facts.output === undefined && facts.engine === undefined)) return;
  for (const followUp of updates) {
    const fresh = /^for the same commanded gear, (?:a |the )?new (?:scan frame|snapshot) after the shift settled[:,] (.+)$/
      .exec(followUp.toLowerCase().trim().replace(/[.!]$/, ""));
    if (fresh) {
      const sample = parseReport(fresh[1]);
      if (!sample || sample.input === undefined || sample.output === undefined) return;
      if (!sample.range && !facts.duplicate) sample.range = facts.range;
      facts = { ...sample, paired: true, steady: true };
    } else if (!completeSample(facts, compare, followUp)) return;
  }
  const { input, output, range } = facts;
  if (facts.duplicate || facts.apart || (facts.steady && facts.shifting))
    return clarify("The supplied observations do not describe one unambiguous operating point.", "What were the two shaft speeds and gear state in one scan frame?");
  if (input === undefined && output === undefined)
    return clarify("Engine speed alone does not establish either transmission shaft speed.",
      "What were the transmission input (turbine) and output shaft speeds in the same scan frame?");
  if (input === undefined || output === undefined)
    return clarify(input === undefined && facts.engine !== undefined ? "The engine and transmission input can turn at different speeds across the converter." : evidence.relationship,
      `What was the transmission ${input === undefined ? "input (turbine)" : "output"} shaft speed in the same scan frame?`);
  if (!Number.isFinite(input) || !Number.isFinite(output) || input <= 0 || output <= 0)
    return clarify("This forward-drive comparison requires two positive shaft speeds. A stationary output cannot be used as the divisor.",
      "Do you have a recorded moving sample with valid input and output speed signals?");
  if (!facts.paired) return clarify("Speed can change between scan frames.", "Were both shaft speeds captured in the same scan frame?");
  const ratio = input / output;
  if (!Number.isFinite(ratio)) return;
  const display = Number(ratio.toPrecision(8));
  const detail = `Input ${input} rpm divided by output ${output} rpm gives an observed ratio of ${display}:1.`;
  if (!compare) return { urgency: "UNDETERMINED", title: `Observed transmission ratio: ${display}:1`, equivalentAnswers: [`${ratio}:1`], detail, sources };
  if (!facts.steady || facts.shifting) return clarify(detail + " A shift transition can pass through intermediate ratios.",
    "What do the paired speeds show after the commanded gear has settled?");
  if (!range || !range.every(Number.isFinite) || range[0] <= 0 || range[1] < range[0])
    return clarify(detail, "What input-to-output ratio range does the vehicle procedure specify for that commanded gear?");
  const inside = ratio >= range[0] && ratio <= range[1];
  return { urgency: "UNDETERMINED", title: `Observed ratio is ${inside ? "within" : "outside"} the supplied range`,
    detail: detail + ` The supplied interval is ${range[0]}–${range[1]}:1. ` + (inside ? "This sample meets that gear criterion."
      : "Confirm the speed signals and commanded gear before attributing the discrepancy to an internal transmission fault."), sources };
}
