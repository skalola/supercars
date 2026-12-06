import type { ConsumerGuidance } from "./consumer-guidance";
import { asPressure, pressureAmount, pressureText, pressureUnit } from "./line-pressure-observations";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { numeral } from "./measurement-quantity";

const tests = {
  pressure: {
    subject: /^(?:the )?(?:transmission |gearbox )?(?:main[- ]line|line) pressure(?: response)?$/i,
    title: "Compare the pressure-control command with a main-line gauge",
    plan: "If the fitted transmission supports it, have the shop select the service manual’s pressure-control output test. Compare the physical main-line gauge before and during the commanded change at the specified port, range, load and temperature.",
    question: "What did the physical main-line gauge read before and during that same command?",
    source: { label: "Ford commanded hydraulic test and gauge comparison", href: transmissionServiceEvidence.linePressure.source.url },
  },
  converter: {
    subject: /^(?:(?:whether|if) )?(?:the )?(?:(?:torque )?converter (?:clutch|lock[- ]?up)|tcc)(?: (?:actually )?(?:applies|locks(?: up)?|engages))?$/i,
    title: "Compare converter-clutch commands with measured slip",
    plan: "If supported on this transmission, have the shop compare the manufacturer’s converter-clutch apply and release states. At matched gear and load, record actual slip from engine and turbine speeds alongside the command. Use the specified slip range for each state.",
    question: "What was the measured converter slip before and during that same command at comparable gear and load?",
    source: { label: "GM commanded converter-clutch comparison", href: transmissionServiceEvidence.outputTest.source.url },
  },
} as const;
type Goal = keyof typeof tests;
type Status = "accepted" | "inhibited" | "unsupported";
type Response = Pick<ConsumerGuidance, "title" | "detail" | "question">;
const testKind = "(?:bi[- ]?directional|active|output(?: control)?|scan[- ]tool|actuator)";
const selection = new RegExp(`^(?:which|what) ${testKind} test (?:should (?:the shop|we|i) (?:use|run)(?: to (?:check|test|verify)| for)|(?:checks|tests|verifies)) (.+?)\\?$`, "i");
const howToSelect = /^how can (?:the shop|we|i) use (?:a |the )?(?:scan tool|scanner) to (?:check|test|verify) (.+?)\?$/i;
const toolCapability = /^can (?:a |my )(?:basic |generic )?code reader run (?:the )?(.+?) (?:output|active) test\?$/i;
const unspecified = new RegExp(`^(?:which|what) ${testKind} test should (?:the shop|we|i) (?:use|run) (?:on|for) (?:my|the|this) (?:transmission|gearbox)\\?$`, "i");
const resultRequest = /^(?:did (?:the (?:clutch|pressure)|it) (?:respond|change)|is the (?:clutch|solenoid) bad|what does (?:that|this) (?:mean|show))\?$/i;
const testReport = /^(?:(?:my|the) (?:scanner|scan tool) (?:says|said) )?(?:the )?(tcc(?: apply| release)?|(?:torque )?converter clutch(?: apply| release)?|(?:main[- ]line|line) pressure(?: increase| decrease)?) (?:output |control )?test (?:was|is) (accepted|inhibited|unsupported|rejected|unavailable)$/i;
const commandEcho = /^(?:the (?:scan tool|scanner) (?:shows|showed) )?(?:commanded (?:on|off)|(?:the )?command (?:was accepted|changed))$/i;
const sameTest = /^(?:during|on|for) (?:that|the) same (?:test|command)( at (?:steady|matched) gear and load)?[:,]?\s+/i;
const gauge = new RegExp(String.raw`^(?:the )?(?:physical |mechanical )?main[- ]line gauge (?:went|changed) from ${pressureAmount}\s*${pressureUnit} to ${pressureAmount}\s*${pressureUnit}$`, "i");
const slip = new RegExp(String.raw`^(?:the )?(?:measured|actual) (?:TCC|converter(?:[- ]clutch)?) slip (?:went|changed) from (${numeral})\s*rpm to (${numeral})\s*rpm$`, "i");

function goalFor(text: string): Goal | undefined {
  if (tests.pressure.subject.test(text)) return "pressure";
  if (tests.converter.subject.test(text)) return "converter";
}

function measuredResponse(goal: Goal, field: string, matchedLoad: boolean, action?: string): Response | undefined {
  if (goal === "pressure") {
    const pair = gauge.exec(field);
    if (!pair || /mPa\b/.test(field)) return;
    const before = asPressure(pair[1], pair[2]), after = asPressure(pair[3], pair[4]);
    if (!Number.isFinite(before.kPa) || !Number.isFinite(after.kPa)) return;
    const delta = Number(after.kPa.toPrecision(14)) - Number(before.kPa.toPrecision(14));
    const change = delta === 0 ? "stayed level" : delta > 0 ? "rose" : "fell";
    const expected = action === "increase" ? delta > 0 : action === "decrease" ? delta < 0 : undefined;
    const tracking = expected === undefined ? "" : expected ? " The reading moved in the requested direction." : " The gauge did not move in the requested direction.";
    return { title: `Measured main-line pressure ${change} during the test`,
      detail: `The gauge went from ${pressureText(before)} to ${pressureText(after)}.${tracking} Compare the response with the service range at those operating points. This pair alone cannot identify a faulty solenoid or verify clutch pressure.` };
  }
  const pair = slip.exec(field);
  if (!pair) return;
  if (!matchedLoad) return { title: "Match gear and load for the slip comparison", detail: "Converter slip also changes with engine load and gear.", question: "Were both readings from that command at comparable gear and load?" };
  const values = pair.slice(1).map(value => Number(value.replaceAll(",", "")));
  if (!values.every(Number.isFinite)) return;
  const delta = Math.abs(values[1]) - Math.abs(values[0]);
  const trend = delta === 0 ? "stayed level" : delta < 0 ? "fell" : "rose";
  return { title: `Measured converter slip magnitude ${trend}`,
    detail: `The speed difference went from ${values[0]} to ${values[1]} rpm during the command. Compare the magnitude with the fitted unit’s target for the requested state before judging lockup or holding capacity.` };
}

export function transmissionOutputTest(inquiry: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  if (!/\b(?:test|scan tool|scanner)\b/i.test(inquiry)) return;
  let goal: Goal | undefined, status: Status | undefined;
  let pendingReading: string | undefined;
  let measured: Response | undefined;
  let choosing = false, capability = false, conflictingCommand = false, otherObservation = false;
  let action: string | undefined;
  let blocker: string | undefined;
  let asksForPartVerdict = false;
  for (const [index, turn] of [inquiry, ...updates].entries()) {
    const fields = turn.trim().replace(/[.!]$/, "").split(/[.!]\s+|;\s*/);
    for (const field of fields) {
      const tool = toolCapability.exec(field);
      const select = selection.exec(field) ?? howToSelect.exec(field) ?? tool;
      if (!index && (select || unspecified.test(field))) {
        if (choosing) return;
        if (select) {
          goal = goalFor(select[1]);
          if (!goal) return;
        }
        capability = Boolean(tool);
        choosing = true;
        continue;
      }
      if (index && choosing && !goal) {
        const subject = field.replace(/^(?:i want to (?:check|test)|we need to verify) /i, "");
        goal = goalFor(subject);
        if (goal) continue;
      }
      const run = testReport.exec(field);
      if (run) {
        const target: Goal = /pressure/i.test(run[1]) ? "pressure" : "converter";
        if (status || (goal && goal !== target)) return;
        goal = target;
        action = /\b(increase|decrease|apply|release)$/i.exec(run[1])?.[1].toLowerCase();
        const state = run[2].toLowerCase();
        status = state === "accepted" ? "accepted" : /unsupported|unavailable/.test(state) ? "unsupported" : "inhibited";
        continue;
      }
      if (!goal || !status) return;
      if (resultRequest.test(field)) {
        if (/ bad\?$/i.test(field)) asksForPartVerdict = true;
        if ((goal === "pressure" && /clutch/i.test(field)) || (goal === "converter" && /pressure/i.test(field))) return;
        continue;
      }
      const corrected = /^at the measurement the active command was (on|off)$/i.exec(field);
      if (index && conflictingCommand && corrected) {
        conflictingCommand = corrected[1].toLowerCase() !== (action === "apply" ? "on" : "off");
        continue;
      }
      if (commandEcho.test(field)) {
        if ((action === "apply" && /commanded off$/i.test(field)) || (action === "release" && /commanded on$/i.test(field))) conflictingCommand = true;
        continue;
      }
      const condition = /^(?:the (?:tool|scanner) (?:said|reported) )?(fluid temperature|selector range|vehicle speed) was outside the permitted range$/i.exec(field);
      if (status === "inhibited" && condition) {
        blocker = condition[1].toLowerCase();
        continue;
      }
      if (/^(?:the solenoid clicked|(?:the )?commanded (?:pressure|slip) changed)$/i.test(field) || /^(?:on another (?:drive|car)|during a different test) (?:measured tcc slip|the main-line gauge) went from [\d.,+\- a-z]+$/i.test(field)) {
        otherObservation = true;
        continue;
      }
      if (status === "inhibited" && /^(?:the )?(?:main-line gauge|measured tcc slip) stayed flat$/i.test(field)) continue;
      if (pendingReading && /^(?:yes,? )?(?:both readings were (?:from that command )?at (?:steady|matched) gear and load|same command, same gear and load)$/i.test(field)) {
        measured = measuredResponse(goal, pendingReading, true, action);
        pendingReading = undefined;
        continue;
      }
      const linked = sameTest.exec(field);
      if (!linked || status !== "accepted" || measured) return;
      const reading = field.slice(linked[0].length);
      measured = measuredResponse(goal, reading, Boolean(linked[1]), action);
      if (!measured) return;
      if (measured.question) pendingReading = reading;
    }
  }
  let response: Response;
  if (!goal) {
    if (!choosing) return;
    response = { title: "Choose the test by the response you need", detail: "A pressure-control test measures hydraulic response. A converter-clutch test measures a change in slip.",
      question: "Are you checking main-line pressure or converter lockup?" };
  } else if (conflictingCommand) {
    response = { title: "Confirm the active command state", detail: "The reported command state disagrees with the selected test. The readings cannot be assigned to the requested state.",
      question: "Which output state was active at the instant the response was measured?" };
  } else if (blocker) {
    response = { title: "The output was inhibited by an enable condition", detail: `The controller reported that ${blocker} was outside its permitted range. This run provides no component response to evaluate. Have the shop verify the fitted unit’s prerequisites before repeating the comparison.` };
  } else if (status === "inhibited" || status === "unsupported") {
    response = { title: status === "inhibited" ? "The controller did not run the output test" : "Verify test support for this transmission",
      detail: status === "inhibited" ? "The controller declined the request. A flat reading during an inhibited test cannot establish a component fault." : "The tool reported that this function is unavailable. That leaves the component untested.",
      question: status === "inhibited" ? "Which enable condition did the tool report for the fitted transmission?" : "Which transmission and scan-tool function are listed in its service procedure?" };
  } else if (status === "accepted") {
    response = measured ?? { title: "Verify the response independently", detail: "The controller accepted the request. The commanded state records what it was asked to do." + (otherObservation ? " That observation does not measure the requested output during this test." : ""), question: tests[goal].question };
  } else if (capability) {
    response = { title: "Check for transmission output-control support", detail: `Reading fault codes is a different capability from commanding a transmission output. Check the tool’s coverage for the fitted controller. ${tests[goal].plan}` };
  } else {
    response = { title: tests[goal].title, detail: tests[goal].plan };
  }
  if (asksForPartVerdict && status === "accepted" && measured && !response.question) {
    response = { title: "Check the fitted unit’s diagnostic criteria", detail: response.detail,
      question: "What did the vehicle-specific test specify, and which follow-up check isolated the suspected component?" };
  }
  return { ...response, topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: goal ? [tests[goal].source] : [tests.pressure.source, tests.converter.source] };
}
