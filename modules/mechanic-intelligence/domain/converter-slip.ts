import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanicalMeasurements } from "./mechanical-measurement-evidence";
import { connector, formatMeasurementAnswer, numeral } from "./measurement-quantity";
import { measurementQuestionStem } from "./measurement-report";

const evidence = mechanicalMeasurements.converter;
const sources = [{ label: evidence.source.publisher + " measurement reference", href: evidence.source.url }];
const subject = /\b(?:torque converter|converter clutch|tcc|converter slip)\b/i;
const measuredQuestion = /^what (?:is|was) (?:the )?(?:(?:measured|signed|observed) )?(?:(?:torque )?converter(?: clutch)? |tcc )?slip(?: speed)?\?$/;
const limitQuestion = /^(?:how (?:far|much) (?:above|over) the (?:supplied |stated )?(?:limit|maximum) (?:is|was) (?:it|the (?:converter )?slip)|by how much does (?:it|the (?:converter )?slip) exceed the (?:maximum|limit))\?$/;
const role = "(engine|impeller|turbine(?: shaft)?|transmission input shaft)";
const rpm = String.raw`(?:rpm|rev/min)`;
const channel = new RegExp(String.raw`^(?:the )?${role}(?: (?:speed|rpm))?${connector}(${numeral})\s*${rpm}$`);
const paired = new RegExp(String.raw`^(?:the )?${role} and ${role} (?:shaft )?speeds?${connector}(${numeral})\s*(?:${rpm}\s*)?and\s*(${numeral})\s*${rpm}$`);
const maximum = new RegExp(String.raw`^(?:the )?(?:supplied |stated )?(?:(?:maximum|max) (?:converter )?slip|(?:converter )?slip (?:upper limit|maximum|limit))${connector}(${numeral})\s*${rpm}$`);
const command = /^(?:the )?(?:tcc|converter clutch) (?:is |was )?commanded (?:fully )?(locked|applied|on|off|released|unlocked|modulated)$/;
const steady = /^(?:(?:an automatic is |the transmission is )?in (?:a |the )?)?(?:stable gear|steady (?:gear|speed|load|cruise|throttle)|constant (?:speed|load))$/;
const frame = "(?:scan frame|scan sample|sample|snapshot|instant)";
const framePrefix = new RegExp(`^(?:(?:in|at|from) (?:the |that )?same |(?:in|from) (?:one|a single) |same )${frame}[:,] `);
const frameSuffix = new RegExp(` (?:in|at|from) (?:the |that )?same ${frame}$`);
const confirmedPair = new RegExp(`^(?:both (?:speeds|readings)|the two speeds) were (?:recorded|captured|taken) (?:together|in (?:the same|one) ${frame})$`);
const number = (raw: string) => Number(raw.replaceAll(",", ""));
const format = (value: number) => Number(value.toFixed(9));

type Channel = "engine" | "turbine";
function converterSample(report: string) {
  const speeds = new Map<Channel, { value: number; sentence: number }>();
  let state: string | undefined, limit: number | undefined, stable = false, together = false;
  function record(label: string, value: string, sentence: number) {
    const key = /engine|impeller/.test(label) ? "engine" : "turbine";
    const rpm = number(value);
    if (speeds.has(key) || !Number.isFinite(rpm) || rpm < 0) return false;
    speeds.set(key, { value: rpm, sentence });
    return true;
  }
  // Read only complete affirmative statements. Commas inside a grouped RPM
  // value remain part of the number. A later scan cannot supply a missing shaft.
  for (const [i, statement] of report.split(/\.\s+|;\s*/).entries()) {
    if (confirmedPair.test(statement)) { together = true; continue; }
    const text = statement.replace(/^(?:torque converter|(?:tcc|converter) slip)[:,] /, "")
      .replace(framePrefix, "").replace(frameSuffix, "").replace(/(commanded (?:fully )?(?:locked|applied|on|released|off|modulated|unlocked)) in a stable gear$/, "$1, in a stable gear");
    for (const part of text.split(/,\s+|\s+and\s+(?=(?:the |supplied ))/)) {
      if (/^(?:torque converter|(?:tcc|converter) slip)$/.test(part)) continue;
      const request = command.exec(part);
      if (request) {
        if (state !== undefined) return;
        state = request[1];
        continue;
      }
      if (steady.test(part)) { stable = true; continue; }
      const bound = maximum.exec(part);
      if (bound) {
        if (limit !== undefined) return;
        limit = number(bound[1]);
        if (!Number.isFinite(limit) || limit < 0) return;
        continue;
      }
      const both = paired.exec(part);
      if (both) {
        if (!record(both[1], both[3], i) || !record(both[2], both[4], i)) return;
        continue;
      }
      for (const operand of part.split(" and ")) {
        const hit = channel.exec(operand);
        if (!hit || !record(hit[1], hit[2], i)) return;
      }
    }
  }
  const engine = speeds.get("engine"), turbine = speeds.get("turbine");
  if (engine && turbine) return { engine: engine.value, turbine: turbine.value, paired: together || engine.sentence === turbine.sentence, state, stable, limit };
}

function clarify(question: string, detail: string = evidence.relationship): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: "Confirm the converter-slip measurement", detail, question, sources };
}

export function converterSlipInquiry(inquiry: string, followUp?: string, allowReport = false): ConsumerGuidance | undefined {
  const text = measurementQuestionStem(inquiry).trim().toLowerCase();
  if (!subject.test(text) || !/\d\s*(?:rpm|rev\/min)\b/.test(text)) return;
  const clauses = text.replace(/\.$/, "").split(/\.\s+(?=[^.?]*\?$)/);
  const [report, question] = clauses;
  const asksLimit = !!question && limitQuestion.test(question);
  if (question && !measuredQuestion.test(question) && !asksLimit && question !== "what else do you need?") return;
  if (!allowReport && !question) return;
  let sample = converterSample(report);
  if (followUp !== undefined) {
    const update = followUp.trim().toLowerCase().replace(/[.!]$/, "");
    if (sample && !sample.paired && confirmedPair.test(update)) sample.paired = true;
    else if (framePrefix.test(update)) sample = converterSample(update);
    else return;
  }
  if (!sample?.paired) return clarify("What were the engine and turbine speeds in rpm in the same scan sample?");
  const slip = format(sample.engine - sample.turbine);
  const calculation = `Converter slip is ${sample.engine} − ${sample.turbine} = ${slip} rpm.`;
  const comparable = sample.stable && /^(?:locked|applied|on)$/.test(sample.state ?? "") && slip >= 0;
  const excess = comparable && sample.limit !== undefined ? format(slip - sample.limit) : undefined;
  if (asksLimit && excess === undefined) return clarify(
    "What slip limit applies at the measured load and commanded clutch state?", calculation);
  const interpretation = excess === undefined ? "A pass/fail comparison needs the applicable slip limit and matching commanded clutch state and load."
    : excess > 0 ? `That is ${excess} rpm above the supplied maximum of ${sample.limit} rpm.`
    : `That is within the supplied upper limit of ${sample.limit} rpm.`;
  const answer = asksLimit && excess !== undefined ? Math.max(0, excess) : slip;
  return { urgency: "UNDETERMINED", title: formatMeasurementAnswer(followUp ?? inquiry, String(answer), "rpm", asksLimit ? "Amount above the supplied limit" : "Converter slip"),
    equivalentAnswers: [`${answer} rpm`], detail: calculation + " " + interpretation, sources,
    nextChecks: excess !== undefined && excess > 0 ? ["Verify the engine and turbine signals and compare the trace with the commanded slip target at the same load. After a repair, repeat that comparison under the same conditions."] : undefined };
}
