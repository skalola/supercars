import type { ConsumerGuidance } from "./consumer-guidance";
import { electricalCircuitSources } from "./electrical-circuit-sources";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { voltagePattern, voltsFromReading } from "./voltage-reading";

const sources = [
  { label: "Hyundai shift request and actuator diagnostic example", href: transmissionServiceEvidence.shiftControl.source.url },
  { label: electricalCircuitSources.flukeCircuitDrop.title, href: electricalCircuitSources.flukeCircuitDrop.href },
];
function reply(title: string, detail: string, question?: string): ConsumerGuidance {
  return { title, detail, question, sources, urgency: "UNDETERMINED" };
}

const interpretation = /^(?:where (?:should i look|is the (?:loss|fault|voltage drop))|what (?:does (?:this|that) (?:mean|show)|should (?:we|i) check(?: next)?)|did the (?:shift )?solenoid (?:operate|move)|is (?:the |this )?(?:wire |voltage )?drop (?:acceptable|within spec))\?$/;
const instrument = /^(?:which|what) (?:tool|instrument)(?:s)? (?:checks?|can (?:check|separate)) (?:the )?(?:shift-control |shift )?input (?:and|from) (?:the )?(?:solenoid )?output\?$/;
const inputContext = /^(?:(?:i|we) (?:pulled|pressed|tapped) (?:the |my )?(upshift|downshift) paddle|(?:my |the )?(?:shift|upshift|downshift) paddle (?:does nothing|doesn['’]t work))$/;
const requestField = /^(?:the )?(?:tcm|transmission controller) (upshift|downshift) request (?:pid )?(?:(?:stayed|was|is|reads?) )?(on|off|active|inactive)$/;
const commandField = /^(?:the |tcm )?(?:shift )?solenoid(?: [a-f])? command (?:(?:stayed|was|is|reads?) )?(on|off|active|inactive)$/;

function requestAndCommand(report: string, question: string, followUp?: string) {
  const fields = report.split(/\.\s+|, (?:but )?| and /);
  const action = inputContext.exec(fields[0]);
  if (action && fields.length === 1 && !followUp && (instrument.test(question) || interpretation.test(question))) {
    return reply("Compare the scan data with the electrical output", "Use transmission live data to see whether the controller registered the paddle and requested the relevant solenoid. A shop can compare the physical control signal and coil current during the same event. For a pulsed signal, use a scope and the vehicle’s expected waveform.");
  }
  if (!interpretation.test(question)) return;
  const [request, command, extra] = action ? fields.slice(1) : fields;
  const input = requestField.exec(request ?? "");
  const linked = followUp && /^during that same shift[,]? (.+?)[.!]?$/i.exec(followUp.trim());
  if (followUp && (!linked || command)) return;
  const commandText = linked ? linked[1].toLowerCase() : command;
  const output = commandText && commandField.exec(commandText);
  if (!input || extra !== undefined || (commandText && !output) || (action?.[1] && action[1] !== input[1])) return;
  if (input[2] === "off" || input[2] === "inactive") {
    if (!action?.[1] || (output && /^(?:on|active)$/.test(output[1]))) return;
    return reply("Trace the shift request into the controller", `You operated the ${input[1]} paddle, but the controller’s reported input stayed inactive. Confirm the correct live-data channel and capture the switch and input path during the complaint before drawing a conclusion about the solenoid.`);
  }
  if (!output) return reply("Check the solenoid command", "The controller registered the shift request.", "What command did it report for the applicable solenoid during that shift?");
  if (/^(?:off|inactive)$/.test(output[1])) return reply("Check whether this shift calls for the solenoid", "The controller saw the request and reported the solenoid command off. Check the shift schedule, enable conditions and inhibits for this transmission before evaluating the output wire.");
  return reply("Verify the physical solenoid response", "The controller saw the request and reported a command. A shop can compare the actual control signal and coil current during the event, then check the hydraulic or gear response if the electrical readings meet specification.");
}

const voltage = voltagePattern.source;
const namedPin = new RegExp(String.raw`^(?:the )?(tcm|controller|solenoid) control (?:pin|terminal) (?:(?:read|reads|was|is) )?(${voltage})$`, "i");
const wireLimit = new RegExp(String.raw`^(?:(?:the )?(?:maximum|max) (?:control )?wire drop|(?:the )?(?:control )?wire drop limit) (?:(?:is|was) )?(${voltage})$`, "i");
const linkedLimit = new RegExp(String.raw`^for that same control wire under that load, (?:the )?maximum drop (?:is|was) (${voltage})[.!]?$`, "i");
const wireContext = /^(?:the )?shift solenoid ([a-f])[, :]\s*(.+)$/;
const checkConditions = "Were both ends of this control wire measured at the same instant against the same reference under the specified steady load?";

function switchingCapture(capture: string, solenoid: string) {
  const paired = /^same loaded capture, same (?:ground|reference): (.+)$/.exec(capture);
  if (!paired) return;
  const signals = paired[1].split(/, | and /).map(part => /^(expected pulses|no pulses) at the (tcm|solenoid) control pin$/.exec(part));
  if (signals.length !== 2 || !signals[0] || !signals[1] || signals[0][2] === signals[1][2]) return;
  const [controller, actuator] = signals[0][2] === "tcm" ? [signals[0][1], signals[1][1]] : [signals[1][1], signals[0][1]];
  if (controller !== "expected pulses") return reply("Verify the controller output for this command", "The expected pulses were absent at the controller terminal. These traces cannot localize a loss to the wire. Confirm the commanded state, terminal identity and test setup.");
  if (actuator === "no pulses") return reply("The pulses are lost between the two control pins", `The expected switching signal was present at the controller and absent at shift solenoid ${solenoid.toUpperCase()} in the same loaded capture. Trace the wire and connectors between those points. The capture does not identify a failed part.`);
  return reply("The pulses reached the solenoid control pin", "Both endpoints showed the expected switching signal in this capture. Verify coil current and hydraulic response to establish whether the solenoid operated.");
}

function loadedWire(report: string, question: string, followUp?: string) {
  if (!interpretation.test(question)) return;
  const context = wireContext.exec(report);
  if (!context) return;
  const [, solenoid, observation] = context;
  const [state, ...readings] = observation.split(/\.\s+/);
  if (/\b(?:pwm|pulse[- ]width|pulsed)\b/.test(state)) {
    if (/^(?:pwm|pulsed) under (?:the specified )?load$/.test(state) && (followUp ? readings.length === 0 : readings.length === 1)) {
      const trace = switchingCapture(followUp?.toLowerCase().trim().replace(/[.!]$/, "") ?? readings[0], solenoid);
      if (trace) return trace;
    }
    return reply("Compare the switching waveforms", "Averaged meter readings can hide the switching pattern. Compare synchronized traces at both ends of the same control wire against the vehicle-specific waveform.", "What did the two traces show during the same commanded pulse?");
  }
  if (!/^(?:steady on under (?:the specified )?load|under (?:the specified )?load with a steady on command)$/.test(state)) {
    return reply("Confirm the loaded test conditions", "A disconnected circuit or changing command cannot establish a steady loaded wire drop.", checkConditions);
  }
  const [capture, limitText, extra] = readings;
  const paired = /^(?:same instant, same (?:ground|reference)|simultaneous readings (?:to|against) (?:the )?same (?:ground|reference)):\s*(.+)$/.exec(capture ?? "");
  const pins = paired?.[1].split(/, | and /).map(part => namedPin.exec(part));
  if (!pins || pins.length !== 2 || !pins[0] || !pins[1] || (pins[0][1] === "solenoid") === (pins[1][1] === "solenoid")) {
    return reply("Match the two control-wire terminals", "The comparison needs the controller and solenoid ends of the same conductor.", checkConditions);
  }
  const endpoints = [voltsFromReading(pins[0][2]), voltsFromReading(pins[1][2])];
  if (endpoints.some(value => !Number.isFinite(value) || Math.abs(value) > 18)) return;
  const drop = Number(Math.abs(endpoints[0] - endpoints[1]).toPrecision(12));
  const observed = `The two control pins for shift solenoid ${solenoid.toUpperCase()} differ by ${drop} V under the reported load.`;
  const limit = followUp && !limitText ? linkedLimit.exec(followUp.trim()) : wireLimit.exec(limitText ?? "");
  if (extra !== undefined || (followUp && limitText) || (limitText && !limit)) return;
  if (!limit) return reply("Check the allowed control-wire drop", observed, "What maximum drop does the service procedure allow across that wire under this load?");
  const maximum = voltsFromReading(limit[1]);
  if (!Number.isFinite(maximum) || maximum < 0 || maximum > 18) return;
  if (drop > maximum) return reply("Excessive loss between the controller and solenoid", `${observed} The supplied maximum is ${maximum} V. The measured section includes the wire and its connections. Narrow the loss within that section before selecting a part.`);
  return reply("The control wire meets the supplied drop limit", `${observed} The supplied maximum is ${maximum} V. This checks the conductor at this operating point. Coil current and actual shift response require separate evidence.`);
}

export function shiftControlInquiry(report: string, question: string, followUp?: string) {
  return loadedWire(report, question, followUp) ?? requestAndCommand(report, question, followUp);
}
