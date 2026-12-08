import { scopeSource } from "./electrical-circuit-sources";
import { logTimePattern, readLogTime } from "./sampling-window";
import { readVoltageCapture } from "./voltage-capture-timing";

const width = new RegExp(`^(?:could|can|does|did|would|might) (?:it|this|that|the (?:logger|recorder|scope|trace|capture|recording)|(?:this|that) (?:trace|recording)) (?:have )?(?:miss(?:ed)?|hide|catch|detect|capture|rule out|exclude) (?:a |an )?(?:(${logTimePattern}) )?(?:voltage )?(?:dip|dropout|interruption)(?: during (?:the|that) (?:stumble|cutout|flicker|event|symptom))?\\??$`);
const source = { label: "Tektronix sample and peak-detect acquisition modes", href: "https://download.tek.com/manual/070973105.pdf#page=84" };
const sources = [scopeSource, source];
const ms = (seconds: number) => Number((1000 * seconds).toPrecision(7)) + " ms";

// The technician may be the grammatical subject of the conclusion. Scope
// first-person exclusion questions to the recording only when a capture is
// independently present in the report. Its timing still decides the answer.
function captureQuestion(question: string) {
  const ask = question.replace(/^(can|could) (?:i|we) (?:use (?:this|the) (?:recording|capture|trace) to )?(?=(?:rule out|exclude) )/, "$1 this recording ");
  return width.exec(ask);
}

export function isDropoutSamplingInquiry(report: string, question: string) {
  return /\b(?:(?:raw|instantaneous) voltage (?:samples|timestamps)|voltage log|display (?:updated|refreshed)|voltage channel|(?:mean|average) voltage every)\b/.test(report) && Boolean(captureQuestion(question));
}

export function dropoutSamplingInquiry(statements: string[], question: string, replyStarts: ReadonlySet<number>) {
  const target = captureQuestion(question);
  if (!target) return;
  const capture = readVoltageCapture(statements, replyStarts, !target[1]);
  if (!capture) return;
  const duration = target[1] ? readLogTime(target[1])?.seconds : capture.durationReply;
  if (duration === 0) return;
  const { device, outside, aligned, setting, rowSpacing, gaps, period, refresh, rows, partial } = capture;
  if (outside) return { title: "The recording missed the symptom window",
    detail: `The ${device} recording did not cover the symptom. Its sampling speed cannot establish the voltage during that event.`,
    question: `Can you capture the voltage across the ${device} through the symptom?`, sources };
  if (partial) return { title: "Capture the entire symptom",
    detail: `The raw ${device} samples cover only part of the symptom. Voltage outside that span is unknown.`,
    question: `Can you record that channel continuously from before the symptom through recovery?`, sources };
  if (duration === undefined) return { title: "Establish the shortest event to capture",
    detail: `The relevant sample interval depends on how long the suspected ${device} voltage dip lasts.`,
    question: "What dropout duration do you want to check against this recording?", sources };
  if (rowSpacing) return { title: "An averaged row can hide a brief dip",
    detail: `The recorder saved mean voltage every ${ms(rowSpacing)}. Row spacing does not establish the minimum voltage or the averaging window. A ${ms(duration)} dip can be diluted in an average.`,
    question: `Is there a raw voltage trace or a minimum/peak capture across the ${device} with sufficient time resolution during the symptom?`, sources };
  if (rows && rows.valid < 2) return { title: "Too few voltage readings to establish spacing",
    detail: `The export has ${rows.valid} valid voltage readings. Blank timestamps do not measure the ${device} voltage.`,
    question: "Are there consecutive valid voltage samples during the symptom?", sources };
  const largest = gaps?.length ? Math.max(...gaps) : period;
  if (!largest && refresh) return { title: "Check acquisition behind the display",
    detail: `The display refreshed every ${ms(refresh)}. That does not tell us how often the instrument sampled or whether it retained peaks between updates.`,
    question: `What are the saved raw sample timestamps across the ${device} during the symptom, or what capture mode and minimum pulse width did the meter use?`, sources };
  if (!largest) return { title: "Check the saved channel timing",
    detail: `The recorder setting corresponds to a nominal ${ms(setting!)} interval. The actual spacing and any gaps on the saved ${device} channel are unknown.`,
    question: `What were the consecutive raw voltage sample timestamps across the ${device} during the symptom?`, sources };
  const boundary = rows?.openBoundary ? " A blank at the edge leaves part of the export without voltage coverage." : "";
  const rowDetail = rows ? [rows.missing > 0 && "Blank rows contain no voltage measurement.", `The lowest recorded value is ${rows.minimum} V.`].filter(Boolean).join(" ") + " " : "";
  const timing = gaps ? rowDetail + `The longest gap between the supplied ${rows ? "valid voltage readings" : "raw voltage samples"} is ${ms(largest)}.${boundary}`
    : `The reported saved rate corresponds to one raw voltage sample every ${ms(largest)}.`;
  const timingOnly = aligned ? "" : " Coverage of the symptom has not been established.";
  const span = gaps?.reduce((a, b) => a + b, 0);
  if (span !== undefined && duration > span * (1 + 8 * Number.EPSILON)) return {
    title: "The saved span is shorter than the proposed dropout",
    detail: `${timing} The first and last usable readings span ${ms(span)}, too short to enclose a complete ${ms(duration)} event.`,
    question: "Is there a longer time-aligned capture that includes the onset and recovery?", sources };
  const difference = duration - largest;
  const equal = Math.abs(difference) <= 8 * Number.EPSILON * Math.max(duration, largest);
  if (difference < 0 && !equal) return { title: "The dropout could fit between samples",
    detail: `${timing} A ${ms(duration)} dropout can fall entirely between two sample instants, leaving normal recorded values.${timingOnly}`,
    question: `Is there a faster raw capture across the ${device} during the symptom?`, sources };
  if (equal) return { title: "The dropout spans one sample interval",
    detail: `${timing} A ${ms(duration)} event can put the samples on its transition edges. Timing alone does not guarantee a sample in the interior of the dip.${timingOnly}`, sources };
  return { title: "Sample spacing alone would not hide the whole dropout",
    detail: `${timing} A ${ms(duration)} sustained dip entirely inside this span would include a sample instant. This assumes the stated timing holds throughout the interval, with instantaneous samples and sufficient analog bandwidth. Filtering or averaging can still suppress the measured dip.${timingOnly}`,
    question: aligned ? undefined : `Did those raw ${device} samples cover the symptom?`,
    confirmation: aligned ? undefined : "the raw samples covered the symptom", denial: aligned ? undefined : "the raw samples did not cover the whole symptom", sources };
}
