import { scopeSource } from "./electrical-circuit-sources";
import { pulsedLoadPattern, readPulsedLoad } from "./pulsed-load-observations";

const cycleRef = { label: "Tektronix cycle mean and cycle RMS measurement algorithms",
  href: "https://download.tek.com/manual/DSA-DPO70000D-MSO-DPO-DSA70000C-DPO7000C-and-MSO-DPO5000-.pdf#page=752" };
const reportedLoad = new RegExp(`\\b(?:across (?:the )?|for (?:the )?)(?:${pulsedLoadPattern})\\b`);
const questionLocation = /\b(?:across|at) (?:the )?(.+?)(?:\?|$)/;
const loadAtLocation = new RegExp(`^(${pulsedLoadPattern})(?: terminals?)?$`);
const fmt = (x: number) => String(Number(x.toPrecision(5)));
function intent(question: string) {
  if (/\b(?:if|assuming|hypothetical|would|ac[- ](?:only|coupled)|ripple|frequency|battery|charging|replacement)\b/.test(question)) return;
  if (/^how long (?:did|was) (?:the |that )?(?:voltage )?(?:dip|dropout|interruption)(?: last)?\??$/.test(question)) return "duration";
  if (/^what (?:can we conclude|does (?:this|that) show)\??$/.test(question)) return "interpret";
  if (/^(?:does|can|could|did|is)\b.*\b(?:rule out|exclude|hide|miss)\b.*\b(?:dip|dropout|drop|loss|interruption)\b/.test(question)) return "dropout";
  if (!/^(?:what|can|how|which)\b/.test(question) || /\b(?:should|repair|current|torque|replace|power|speed|cost|specification|ac[- ]only|ripple)\b/.test(question)) return;
  if (/\brms\b/.test(question) && !/\b(?:mean|average)\b/.test(question)) return "rms";
  if (/\b(?:average|mean) voltage\b/.test(question) && !/\brms\b/.test(question)) return "mean";
}

export function isPulsedLoadInquiry(report: string, question: string) {
  return reportedLoad.test(report) && /\b(?:pwm|waveform|averaged|average of|meter minimum|dmm minimum)\b/.test(report) && Boolean(intent(question));
}

export function pulsedLoadInquiry(statements: string[], question: string, replyStarts: ReadonlySet<number>) {
  const ask = intent(question);
  const facts = readPulsedLoad(statements, replyStarts);
  if (!ask || !facts) return;
  const { device, mean, command, bounds, capture, cycle, minimum, widthMs } = facts;
  const location = questionLocation.exec(question)?.[1];
  if (location && !loadAtLocation.test(location)) return;
  const named = location ? loadAtLocation.exec(location)?.[1]
    : new RegExp(`of the (${pulsedLoadPattern})\\b`).exec(question)?.[1];
  if (named && device !== named && !(["pump", "fan"].includes(named) && device.endsWith(" " + named))
    && !(device === "blower motor" && named === "blower")) return;
  const sources = [scopeSource];
  if (ask === "duration") {
    const recorded = [mean !== undefined && `The meter mean was ${fmt(mean)} V.`,
      minimum !== undefined && `Its minimum during the event was ${fmt(minimum)} V.`].filter(Boolean).join(" ");
    if (widthMs !== undefined) return { title: `${fmt(widthMs)} ms between the recorded edges`,
      detail: [recorded, `Subtracting the falling-edge time from the recovery-edge time on the same trace gives ${fmt(widthMs)} ms.`].filter(Boolean).join(" "), sources };
    if (!recorded && !capture) return;
    return { title: "Time the dip from its onset to recovery",
      detail: [recorded, capture?.sameEvent && `The trace recorded ${fmt(capture.volts)} V for ${capture.duration}.`,
        "The available record does not locate both edges of the dip."].filter(Boolean).join(" "),
      question: `On a timestamped voltage trace across the ${device} during the symptom, when did the voltage fall and when did it recover?`, sources };
  }
  if (ask === "mean" || ask === "rms") {
    if (cycle) {
      const value = cycle[ask];
      const metric = ask === "mean" ? "cycle mean" : "total RMS";
      return { title: `${fmt(value)} V ${metric} across the ${device}`,
        detail: `The waveform spends ${fmt(cycle.highFraction * 100)}% of each cycle at ${fmt(cycle.high)} V and the rest at ${fmt(cycle.low)} V. `
          + (ask === "mean" ? `Weighting each voltage by its time fraction gives ${fmt(value)} V.`
            : `Weighting the squared voltages by time and taking the square root gives ${fmt(value)} V RMS. Its arithmetic mean is ${fmt(cycle.mean)} V.`),
        sources: [cycleRef] };
    }
    if (bounds) return { title: "Measure how much of each cycle is high",
      detail: `The trace across the ${device} has levels of ${fmt(bounds.high)} V and ${fmt(bounds.low)} V.`,
      question: "What percentage of each measured cycle did the trace stay high or low?", sources };
    if (ask === "mean" && mean !== undefined) return { title: `${fmt(mean)} V measured average`,
      detail: `The meter reported this average across the ${device} over its measurement window.`, sources };
    if (command !== undefined || mean !== undefined) return { title: "Capture the delivered waveform",
      detail: command !== undefined ? `The ${fmt(command)}% scan value is a request. It does not establish the voltage delivered across the ${device}.`
        : `A meter mean of ${fmt(mean!)} V leaves the waveform shape unknown.`,
      question: `Across the ${device}, what high and low voltages did the scope capture, and how long did each last per cycle?`, sources };
    return;
  }
  if (mean === undefined && !capture) return;
  const meanText = mean === undefined ? "" : `The meter averaged ${fmt(mean)} V across the ${device}. A short dip can be hidden in that average.`;
  if (capture?.sameEvent) return { title: "Use the time-resolved voltage at the symptom",
    detail: `${meanText ? meanText + " " : ""}During the same symptom the scope recorded ${fmt(capture.volts)} V for ${capture.duration} at those terminals. That establishes the voltage during that interval. Compare the command, feed and return on the same time base to distinguish intended switching from a supply or control fault.`, sources };
  return { title: "Capture voltage through the dropout",
    detail: meanText + (capture ? " The scope reading came from a different time." : ""),
    question: `What does a time-resolved voltage trace across the ${device} show during the symptom, with enough resolution to capture the brief interruption?`, sources };
}
