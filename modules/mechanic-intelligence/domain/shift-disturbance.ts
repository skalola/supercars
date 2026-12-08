import type { ConsumerGuidance } from "./consumer-guidance";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { mechanic100Sources } from "./mechanic-100-sources";
import { elapsedSeconds } from "./timestamp-sequence";
import { logTimePattern, readLogTime } from "./sampling-window";

type Signal = "held" | "shift" | "steady" | "late" | "within" | "misfire" | "traction" | "management" | "dip" | "flatCount";
type Duration = NonNullable<ReturnType<typeof readLogTime>>;
type Trace = { signals: Set<Signal>; transition?: Duration; maximum?: Duration; throttle?: string; ownerObservation?: "held" | "shift" | "unknown" };
const event = "(?:jolt|jerk|bump|shudder|hesitation|buck)";
const atEvent = new RegExp(`^(?:during|at) (?:the|this|that(?: same)?|the same) ${event}[:,]?\\s+`, "i");
const linked = new RegExp(`^(?:during|at) (?:that|the) same ${event}[:,]?\\s+`, "i");
const complaint = /^(?:(?:my|the) (?:car|automatic|transmission|gearbox) (?:jerks?|bucks?|jolts?|shudders?) (?:like|as if) (?:a |it(?:’s|'s| is) )?(?:hard shift|shifting(?: hard)?)|it feels like (?:a |the )?(?:hard|harsh) (?:gear ?)?shift)$/i;
const inquiryQuestion = /^(?:is (?:it|this|that) (?:the (?:gearbox|transmission)|a (?:bad|hard|harsh) shift)|was (?:it|this|that) a shift fault|where (?:do|should) (?:i|we) start|what (?:does (?:this|that) (?:show|mean)|should (?:i|we) check(?: next)?))\?$/i;
const speedRatio = "(?:the )?(?:measured |actual )?(?:shaft|input[- ]to[- ]output(?: shaft)?) (?:speed )?ratio";
const timeComparison = new RegExp(`^${speedRatio} reached the new gear in (${logTimePattern})(?: \\((?:service |specified )?max(?:imum)? (${logTimePattern})\\))?$`, "i");
const eventLimit = new RegExp(`^(?:the )?(?:service|specified) (?:maximum|limit) (?:was|is) (${logTimePattern})$`, "i");
const observations: ReadonlyArray<[Signal, RegExp]> = [
  ["held", /^(?:(?:the )?(?:commanded|requested) gear (?:stayed|held|remained)(?: (?:steady|unchanged)| in (?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th)?))|no (?:gear ?shift|shift|gear change) was (?:requested|commanded))$/i],
  ["shift", /^(?:(?:an? |the )?(?:upshift|downshift|gear change|shift) was (?:commanded|requested)|(?:the )?(?:tcm|transmission controller) (?:commanded|requested) (?:an? |the )?(?:upshift|downshift|gear change|shift))$/i],
  ["steady", new RegExp(`^${speedRatio} (?:stayed|held|remained|was) (?:steady|constant|unchanged)$`, "i")],
  ["late", new RegExp(`^${speedRatio} reached the new gear (?:later than|after|outside) the (?:applicable |specified )?(?:service |timing )?limit$`, "i")],
  ["within", new RegExp(`^${speedRatio} reached the new gear within the (?:applicable |specified )?(?:service |timing )?limit$`, "i")],
  ["misfire", /^(?:the )?(?:live |current )?(?:cylinder \d+ )?misfire (?:count(?:er)?s?) (?:rose|increased|climbed|went up)$/i],
  ["traction", /^(?:traction|stability) control (?:requested|commanded) (?:a |an )?(?:engine )?torque (?:cut|reduction)$/i],
  ["management", /^(?:the )?(?:tcm|transmission controller) (?:requested|commanded) (?:a |an )?(?:engine )?torque (?:cut|reduction)$/i],
  ["dip", /^(?:reported |estimated )?engine torque (?:fell|dipped|dropped)$/i],
];

function collect(text: string, trace: Trace): boolean {
  for (const field of text.split(/,\s*(?:and\s+)?|\s+and\s+|;\s*|\.\s+/)) {
    const counts = /^(?:the )?(?:live |current )?(?:cylinder \d+ )?misfire count(?:er)? (?:went|changed) from (\d{1,9}) to (\d{1,9})$/i.exec(field);
    if (counts) {
      const before = Number(counts[1]), after = Number(counts[2]);
      if (after < before) return false;
      trace.signals.add(after > before ? "misfire" : "flatCount");
      continue;
    }
    const timed = timeComparison.exec(field);
    if (timed) {
      const measured = readLogTime(timed[1]);
      if (!measured || measured.seconds <= 0 || trace.transition) return false;
      trace.transition = measured;
      if (!timed[2]) continue;
    }
    const limit = timed?.[2] ?? eventLimit.exec(field)?.[1];
    if (limit) {
      const maximum = readLogTime(limit);
      if (!maximum || maximum.seconds <= 0 || trace.maximum) return false;
      trace.maximum = maximum;
      continue;
    }
    const observation = observations.find(([, expression]) => expression.test(field));
    if (!observation) return false;
    trace.signals.add(observation[0]);
  }
  return true;
}

type Interpretation = Pick<ConsumerGuidance, "title" | "detail" | "question">;
function interpret({ signals, transition, maximum, ownerObservation, throttle }: Trace): Interpretation {
  let timing = "";
  if (transition && maximum) {
    signals.add(elapsedSeconds(maximum, transition) > 0 ? "late" : "within");
    timing = `The measured transition took ${transition.label} against the supplied maximum of ${maximum.label}. `;
  }
  const has = (signal: Signal) => signals.has(signal);
  const shiftResult = has("late") || has("within");
  if ((has("misfire") && has("flatCount")) || (has("held") && has("shift")) || (has("steady") && (shiftResult || transition)) || (has("late") && has("within")) || (has("held") && (shiftResult || transition))) {
    return { title: "Confirm which readings belong to the jolt", detail: "The gear command or shaft-ratio observations disagree for this event.", question: "What did the command and the input/output shaft speeds show on one time-aligned trace?" };
  }
  if (has("shift") && shiftResult) {
    const details = [`${timing}The measured gear ratio reached the requested gear ${has("late") ? "after" : "within"} its applicable timing limit.`];
    if (has("management")) details.push("The transmission controller also requested a torque reduction. That request can be part of shift control.");
    if (has("traction")) details.push("Traction control also requested less engine torque. Check the intervention and its wheel-speed inputs.");
    if (has("misfire")) details.push("The misfire count rose during the same jolt. Check the engine contribution as well.");
    if (has("late")) details.push("Compare the affected shift’s command and apply response using the fitted transmission’s procedure.");
    else details.push("Timing alone cannot verify shift smoothness or clutch pressure.");
    const external = has("misfire") || has("traction");
    let title = external ? "Check the torque disturbance during the on-time shift" : "The gear change met its timing limit";
    if (has("late")) title = external ? "Investigate both the delayed shift and the torque disturbance" : "Investigate the delayed gear change";
    return { title, detail: details.join(" ") };
  }
  if (has("held") && has("steady")) {
    const held = "The commanded gear and measured shaft ratio stayed steady through the jolt.";
    const leads = [has("misfire") ? "The rising misfire count makes combustion the first engine check. Compare cylinder counts and operating load." : "",
      has("traction") ? "Traction control requested less torque. Compare wheel-speed signals and the intervention status to see what triggered the request." : ""].filter(Boolean);
    if (leads.length) return { title: has("misfire") && has("traction") ? "Check both engine and traction-control evidence" : has("misfire") ? "Check the misfire during the jolt" : "Check the traction-control intervention", detail: [held, ...leads].join(" ") };
    return { title: "The gear held steady through the jolt", detail: held + " A converter-clutch event, an engine torque change or another driveline disturbance can still produce a bump.",
      question: has("flatCount") ? "The reported misfire count stayed flat. Did a torque request or converter-clutch slip change during that jolt?" : "Did the live misfire count, torque requests or converter-clutch slip change at that moment?" };
  }
  if (has("shift") && transition && !maximum) return {
    title: "Compare the shift time with the vehicle’s limit", detail: `The shaft ratio reached the new gear in ${transition.label} after the shift request.`,
    question: "What maximum shift time applies to this gear change under those operating conditions?",
  };
  if (throttle) return { title: "Match the recording to the driving conditions", detail: `You felt the jolt ${throttle}. Give the shop that condition so it can locate the event in its recording.`,
    question: "Does the shop’s trace show a gear change, or a steady shaft ratio with an engine or converter-clutch change?" };
  if (!signals.size && ownerObservation) return {
    title: ownerObservation === "held" ? "Compare what changed while the gear appeared steady" : "Check the timing of the jolt",
    detail: ownerObservation === "held" ? "A bump while the dashboard shows one gear can come from the engine, converter clutch or driveline. The gear display alone cannot distinguish them."
      : "The timing you feel is a clue. A recording of the gear command and shaft speeds can show whether the transmission was actually changing ratio.",
    question: "From a trip you already took, did it happen at steady throttle or when you pressed or released the accelerator?",
  };
  if (!signals.size) return { title: "Find out whether the gear actually changed", detail: "A jolt can feel like a hard shift even in a steady gear.",
    question: "Did it happen while the car was holding one gear or as it changed gears? A shop recording of the jolt can confirm that." };
  return { title: "Match the jolt to the gear command and shaft speeds",
    detail: [has("shift") ? "The controller requested a shift." : "", has("dip") ? "A dip in reported engine torque alone cannot identify its cause." : "",
      has("misfire") ? "The misfire count increased during the jolt." : ""].filter(Boolean).join(" ") || "The report gives only part of the event.",
    question: has("shift") ? "Did the measured shaft ratio reach the commanded gear within the fitted unit’s time limit?" : "At the jolt, did the command and the ratio measured from shaft speeds stay in one gear or change together?" };
}

export function shiftDisturbanceInquiry(inquiry: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  if (!/\b(?:jolt|jerks?|buck|bump|shudder|hesitation|shift)\b/i.test(inquiry)) return;
  const trace: Trace = { signals: new Set() };
  let separateEvent = false;
  for (const [index, turn] of [inquiry, ...updates].entries()) {
    let report = turn.trim().replace(/[.!]$/, "");
    if (report.includes("?")) {
      const parts = report.split(/[.!]\s+(?=[^?!.]+\?$)/);
      if (parts.length !== 2 || !inquiryQuestion.test(parts[1])) return;
      report = parts[0];
    }
    if (!index && complaint.test(report)) continue;
    if (index && complaint.test(inquiry.split(/[.!?]/, 1)[0]) && !trace.signals.size) {
      if (trace.ownerObservation) {
        const throttle = /^(?:it happened )?(at steady throttle|when i (?:pressed|released) the accelerator)$/i.exec(report);
        if (throttle) { trace.throttle = throttle[1].toLowerCase().replace(" i ", " you "); continue; }
      }
      if (/^(?:it|the car|the dash) (?:stayed|held|was) in (?:one gear|the same gear|third|fourth|fifth|sixth|\d+(?:st|nd|rd|th))$/i.test(report)) { trace.ownerObservation = "held"; continue; }
      if (/^(?:it (?:felt like|was) shifting|it happened as it changed gears)$/i.test(report)) { trace.ownerObservation = "shift"; continue; }
      if (/^(?:i (?:don['’]t know|couldn['’]t tell)|(?:i['’]m )?not sure)$/i.test(report)) { trace.ownerObservation = "unknown"; continue; }
    }
    if (index && /^(?:yesterday|on another (?:drive|car)|during a different (?:jolt|shift)),? /i.test(report)) {
      const other = report.replace(/^(?:yesterday|on another (?:drive|car)|during a different (?:jolt|shift)),? /i, "");
      if (!collect(other, { signals: new Set() })) return;
      separateEvent = true;
      continue;
    }
    const marker = index ? linked : atEvent;
    if (!marker.test(report) || !collect(report.replace(marker, ""), trace)) return;
  }
  if (trace.maximum && !trace.transition) return;
  const result = interpret(trace);
  if (separateEvent && result.question) result.detail += " The observation from the other event cannot explain this jolt by itself.";
  return { ...result, topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [
    { label: "GM diagnostic example for a shudder under load", href: transmissionServiceEvidence.torqueDisturbance.source.url },
    { label: mechanic100Sources.gmShiftTrace.title, href: mechanic100Sources.gmShiftTrace.href },
  ] };
}
