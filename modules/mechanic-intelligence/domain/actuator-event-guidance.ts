import { hasConflictingEventLabels, observedStationaryTravel, travelFromStop } from "./actuator-observations";
import { actuatorSegments, assessActuatorProvenance, planActuatorCheck } from "./actuator-provenance";
import type { MeasurementObservation } from "./measurement-observations";
import type { ConsumerGuidance } from "./consumer-guidance";
import chapter from "../../../examples/engineering-chapters/model-process-control-feedback.json";

const sources = [
  { label: "Adapted from Tony R. Kuphaldt, Introduction to Process Control, ch. 2", href: chapter.url },
  { label: chapter.license, href: chapter.licenseUrl },
];
const uncertainty = /\b(?:if|possibly|suppose|might|maybe|would|should|could|seems?|apparently|not|never|nobody|no one|cannot|without|didn['’]t|wasn['’]t|did not|yesterday|earlier|later test|hypothetical|perhaps|allegedly|(?:separate|different|previous|another|prior) (?:sweep|test|vehicle|event|run)|first sample|first instant|at first|initially)\b/i;
const mechanism = "(?:flap|door|runner|shutter|valve|rod|vane|linkage)";
const endpoint = "(open|closed|shut)";
const witnessed = new RegExp(String.raw`\b(?:independent camera (?:confirmed|showed)|(?:technician|mechanic|I|we) (?:directly observed|visually confirmed|saw)) (?:that )?(?:the )?(${mechanism}) (stay(?:ed)?|remain(?:ed)?|reach(?:ed)?|move(?:d)? to) (?:the )?${endpoint}(?: (?:stop|position))?\b`, "gi");
const namedCommand = new RegExp(String.raw`\b(?:the )?(${mechanism}) (?:was )?(?:requested|commanded) (?:to )?${endpoint}\b`, "gi");
const followingCommand = new RegExp(String.raw`^\s+after (?:the |its )?${endpoint} (?:request|command)\b`, "i");

function positionResult(report: string, question: string): ConsumerGuidance | undefined {
  if (/\b(?:valve|motor|actuator|movement|travel|fault|stuck|toast)\b/i.test(question)) {
    const start = travelFromStop(report);
    if (start) return { urgency: "UNDETERMINED", title: "Check travel away from the starting stop",
      detail: `The ${start.member} started against the ${start.stop} stop. The ${start.percent}% command alone does not say where that tool and actuator should position it. Staying still here leaves the cause unresolved.`,
      nextChecks: ["Check how the vehicle procedure defines the command scale. Compare a request away from the starting stop with directly observed travel and position feedback."], sources };
  }
  if (!/\b(?:motion|movement|move|position|motor|actuator|timing|response time|follow\w*)\b/i.test(question)) return;
  const stationaryTravel = observedStationaryTravel(report);
  if (stationaryTravel) {
    const { part, member, target } = stationaryTravel;
    return { urgency: "UNDETERMINED", title: "No travel was observed during the command",
      detail: `You requested the ${part} ${target} and observed the ${member} stay still through the test. If it started at the requested stop, no travel was needed. A motor fault cannot be isolated from this observation alone.`,
      nextChecks: ["Establish the starting position and compare the requested movement, actuator drive and physical travel during one sweep using the vehicle’s procedure."], sources };
  }
  if (uncertainty.test(report) || hasConflictingEventLabels(report)) return;
  // A second event or reversal makes the endpoint ambiguous in free text.
  if (/\b(?:then|subsequently|later|on a repeat|and then|before the request|other (?:bank|actuator))\b/i.test(report)) return;
  const statements = report.split(/[.!]\s+/);
  const matches = statements.flatMap(statement => [...statement.matchAll(witnessed)].map(seen => ({ statement, seen })));
  if (matches.length !== 1) return;
  const [{ seen, statement }] = matches;
  if (!/\b(?:same|that|this) (?:sweep|event|test|run)\b/i.test(statement)) return;
  const part = seen[1].toLowerCase();
  const commands = [...report.matchAll(namedCommand)];
  const following = followingCommand.exec(statement.slice(seen.index + seen[0].length));
  // A named request must be for the actual observed mechanism. A trailing request
  // belongs to the observation only when it is in that same clause.
  if (commands.length + Number(Boolean(following)) !== 1) return;
  if (commands.length && (commands[0][1].toLowerCase() !== part || [...statement.matchAll(namedCommand)].length !== 1)) return;
  const normalize = (word: string) => /^open$/i.test(word) ? "open" : "closed";
  const target = normalize(following?.[1] ?? commands[0][2]);
  const actual = normalize(seen[3]);
  const stationary = /^(?:stay|remain)/i.test(seen[2]);
  const observation = `The ${part} was requested ${target}. The reported physical observation shows it ${stationary ? "stayed" : "reached the"} ${actual}${stationary ? "" : " position"} during that test.`;
  if (actual !== target) return { urgency: "UNDETERMINED", title: "The observed position differed from the request",
    detail: observation + " That establishes a mismatch during the observed test. The observation alone cannot distinguish a motor fault from drive or linkage faults.",
    nextChecks: ["Compare the actuator drive and the linkage response during the same commanded sweep using the vehicle’s procedure."], sources };
  return { urgency: "UNDETERMINED", title: stationary ? "The mechanism was already at the requested position" : "Movement was observed on this sweep",
    detail: observation + (stationary ? " Remaining there does not demonstrate movement." : "") +
      " The observation gives neither elapsed time nor a factory limit. Compare a synchronized command and position trace with the applicable factory timing specification.", sources };
}

const changedConditions = /\b(?:manual|override|simulated|(?:target|setpoint) (?:changed|moved|rose|fell)|(?:load|ballast|luggage) (?:was removed|came off)|(?:effort|load) (?:decreased|fell|dropped))\b/i;
const setpoint = /\b(?:desired idle|target|setpoint) (?:(?:stayed|held|remained)(?: at)?|never (?:moved|came) off) (\d+(?:\.\d+)?)(?:\s+(rpm))?(?=[.,;!](?!\d)|$|\s+(?:and|while|when)\b)/gi;
const speedRecovery = /\b(?:measured (?:engine |idle )?speed|actual (?:revs|rpm|idle speed)) (?:recovered|returned|settled back|came back) to (\d+(?:\.\d+)?)(?:\s+rpm)?(?=[.!;,](?!\d)|$)/gi;
const fixedTarget = /\b(?:target|setpoint) (?:stayed|held|remained) (?:fixed|constant|unchanged)\b/i;
const returned = /\b(?:measured (?:speed|height)|(?:independent )?(?:body[- ]|rear )?height(?: measurement)?) (?:recovered|returned|went back) to (?:the )?target\b/i;
const addedLoad = /\b(?:load (?:came on|increased|was applied|was added)|(?:ballast|luggage|load) was added|(?:a\/?c|air conditioning|compressor) (?:kicked|came|switched) on)\b/i;
const automatic = /\bautomatic (?:mode|control|(?:rear )?levelling)\b/i;
const effort = /\b(?:(?:controller|regulator) increased (?:its )?(?:output|effort)|(?:output|control) effort increased|(?:throttle|idle(?: air)?(?: control| valve)?) duty(?: cycle)? (?:climbed|rose|increased|went up))\b/i;

const rpmReading = String.raw`(\d+(?:\.\d+)?)(?:\s*rpm)?`;
const idleRequest = new RegExp(String.raw`^(?:(?:the )?(?:ecu|ecm|controller) (?:wanted|requested|commanded) ${rpmReading} at idle|(?:the )?(?:target idle|idle target|desired idle)(?: speed)? (?:was|stayed at|held at) ${rpmReading})$`, "i");
const briefDip = new RegExp(String.raw`^(?:it|(?:the )?(?:tach(?:ometer)?|actual (?:idle speed|rpm|revs)|engine speed|idle)) (briefly |momentarily )?(?:fell|dipped|dropped) to ${rpmReading}( for (?:a (?:split second|moment|second)|an instant))?$`, "i");
const stoppedCapture = /^(?:(?:I|we) (?:stopped|quit) (?:logging|recording)|(?:the |my |our )?(?:trace|log|recording|capture) (?:ended|stopped|cut off))$/i;

function truncatedIdleReading(report: string) {
  // Anchor the target, observed speed and capture end in order. A subsequent
  // recovery or a different quantity must not be folded into the same reading.
  const parts = report.split(/(?:[.!;]+(?:\s+|$)|,?\s+(?:and|before)\s+)/i).filter(Boolean);
  if (parts.length !== 3 || !stoppedCapture.test(parts[2])) return;
  const request = idleRequest.exec(parts[0]), actual = briefDip.exec(parts[1]);
  if (!request || !actual || !(actual[1] || actual[3])) return;
  const target = Number(request[1] ?? request[2]), measured = Number(actual[2]);
  if (measured < target) return { target, measured, inferredChannel: /^it /i.test(parts[1]) };
}

function controlRecovery(report: string, question: string, evidence: MeasurementObservation[]): ConsumerGuidance | undefined {
  if (/\b(?:idle|loop|control|recovery|compensation)\b/i.test(question) && /\b(?:fail\w*|fault|recover\w*|compensat\w*|stuck)\b/i.test(question)) {
    const dip = truncatedIdleReading(report);
    if (dip) return { urgency: "UNDETERMINED", title: "The idle trace ended during a brief dip",
      detail: (dip.inferredChannel
        ? `If ${dip.measured} rpm was actual engine speed, it briefly fell below the ${dip.target} rpm target.`
        : `Measured idle briefly fell to ${dip.measured} rpm against the ${dip.target} rpm target.`) +
        " The recording ended before it showed whether speed recovered or stayed low.",
      nextChecks: ["Record target and actual idle speed over the same load change through the vehicle’s specified observation interval before judging recovery."], sources };
  }
  const capture = evidence.find(item => item.source === "logger");
  const aboutSpeed = /\b(?:recover\w*|come back up|return\w*|engine speed|idle|rpm)\b/i.test(question)
    || /^(?:is (?:it|that) (?:taking too long|too slow)|how long did (?:it|that) take)\??$/i.test(question);
  if (capture && evidence.length === 2 && aboutSpeed
    && /\b(?:too long|too slow|how long|how fast|response time|recovery time|slow to recover)\b/i.test(question)) {
    if (capture.window.kind === "single") return { urgency: "UNDETERMINED", title: "Recovery time needs a speed trace",
      detail: "You saw the engine speed dip. One recorded speed point cannot show when it returned to target or how long it stayed low.",
      nextChecks: ["Record target and actual engine speed together from before the dip until speed settles. Compare the elapsed time with the procedure for this vehicle and operating condition."], sources };
    const { spacing, duration, periodSeconds, afterDip } = capture.window;
    const period = Number(periodSeconds.toPrecision(4));
    if (capture.window.kind === "setting") return { urgency: "UNDETERMINED", title: "Check the timestamps in the RPM log",
      detail: `The logger setting corresponds to a nominal interval of ${period} ${period === 1 ? "second" : "seconds"} per sample. The setting alone establishes neither the actual spacing of the readings nor how quickly engine speed recovered.`,
      nextChecks: ["Check the saved timestamps and target and actual engine speed from the dip through the return to target."], sources };
    const cadence = /^(?:every|once|twice)\b/i.test(spacing) ? spacing : `at ${spacing}`;
    const span = duration ? ` for ${duration}` : "";
    const onset = afterDip ? " Logging began after the dip, so its onset may be missing." : "";
    return { urgency: "UNDETERMINED", title: "Use the timestamped speeds to judge recovery",
      detail: `The logger sampled ${cadence}${span}, with a nominal interval of ${period} ${period === 1 ? "second" : "seconds"} between samples.${onset} Recovery time depends on when engine speed dipped and when it returned to target.`,
      nextChecks: ["Share timestamps with target and actual engine speed through the dip and return. If the onset is missing, include it in the next capture. If recovery falls between samples, report the interval between the bracketing readings."], sources };
  }
  const targets = [...report.matchAll(setpoint)], speeds = [...report.matchAll(speedRecovery)];
  const idleSpeed = /\bidle\b/i.test(report) && /\b(?:actual (?:revs|rpm|idle speed)|measured (?:engine|idle) speed)\b/i.test(report);
  const closedLoopIdle = idleSpeed && /\bclosed[- ]loop\b/i.test(report) && !/\b(?:open[- ]loop|fuel[- ]?(?:trim|control|loop)|oxygen sensor)\b/i.test(report);
  // A negation inside a held setpoint has already been assigned to that fact.
  if (uncertainty.test(report.replace(setpoint, "")) || !effort.test(report)
    || !/\b(?:loop|effort|compensat\w*|fault|regulat\w*|control)\b/i.test(question)) return;
  if (changedConditions.test(report) || hasConflictingEventLabels(report)) return;
  const persistent = [...report.matchAll(/\b(?:tach(?:ometer)?|actual (?:revs|rpm|idle speed)) (?:hung|stayed|remained) at (\d+(?:\.\d+)?)(?: rpm)?(?=[.,!;](?!\d)|$|\s+(?:even|as|while|and)\b)/gi)];
  if (persistent.length) {
    if (targets.length !== 1 || persistent.length !== 1 || speeds.length || !/\b(?:desired idle|idle target|target idle)\b/i.test(report)
      || /\b(?:later|then|briefly|initially|subsequently|recovered|eventually|until)\b/i.test(report)) return;
    const target = Number(targets[0][1]), actual = Number(persistent[0][1]);
    if (target > actual) return { urgency: "UNDETERMINED", title: "Idle stayed below target",
      detail: `The target stayed at ${target} rpm and measured speed held at ${actual} rpm despite increased control effort. Idle had not recovered by the end of the reported observation. Those readings do not isolate a failed part.`,
      nextChecks: ["Compare target, measured speed and actuator response over the same load change, using the specified observation interval."], sources };
    return;
  }
  if (!(automatic.test(report) || closedLoopIdle) || !addedLoad.test(report)) return;
  let value = "the unchanged target";
  if (targets.length || speeds.length) {
    if (targets.length !== 1 || speeds.length !== 1 || (!targets[0][2] && !idleSpeed) || Number(targets[0][1]) !== Number(speeds[0][1])) return;
    value = `the unchanged ${targets[0][1]} rpm target`;
  } else if (!fixedTarget.test(report) || !returned.test(report)) return;
  return { urgency: "UNDETERMINED", title: "The response is consistent with load compensation",
    detail: `In automatic mode, control effort increased as the load came on and the measured response returned to ${value}. This shows recovery under the reported load. The remaining control capacity cannot be determined from that event alone.`, sources };
}

function sensorComparison(report: string, question: string): ConsumerGuidance | undefined {
  if (!/\b(?:establish|reconcil\w*|corroborat\w*|conclude|evidence)\b/i.test(question) || uncertainty.test(report)) return;
  const rows = actuatorSegments(report);
  const sensors = rows.filter(row => /\bposition (?:sensor|pid)\b/i.test(row.text));
  const physical = rows.filter(row => /\b(?:direct visual observation|directly observed)\b/i.test(row.text));
  if (rows.length !== 2 || sensors.length !== 1 || physical.length !== 1 || sensors[0].id === physical[0].id) return;
  const reference = physical[0];
  const disagrees = /\b(?:contradict\w*|disagreed with) (?:the )?(?:sensor|reported (?:position|travel))\b/i.test(reference.text);
  const agrees = /\b(?:agreed|matched) with (?:the )?reported (?:position|travel)\b/i.test(reference.text);
  if (agrees === disagrees) return;
  // Reuse the structured planner's event, role and provenance validation. No
  // sensor-to-physical comparison is inferred solely from an open/close request.
  const assessment = assessActuatorProvenance(report, { question: "POSITION", observations: [
    { fact: "SENSOR", segment: sensors[0].id }, { fact: "PHYSICAL", segment: reference.id },
    { fact: agrees ? "SAME_EVENT_AGREES" : "SAME_EVENT_DISAGREES", segment: reference.id },
  ] });
  if (assessment.accepted && ["RECONCILE_FEEDBACK", "RESPONSE_CORROBORATED"].includes(assessment.decision)) return { urgency: "UNDETERMINED", title: agrees ? "The observed travel supports the reported position"
    : "Reconcile the observed position with the sensor", detail: assessment.explanation, sources };
}

// Select existing provenance decisions when the report only establishes a request,
// a signal origin or an instant. None of these facts establishes actuator motion.
function incompleteObservation(report: string, question: string): ConsumerGuidance | undefined {
  const inquiry = report + " " + question;
  if (!/\b(?:actuator|flap|blend[- ]door|air[- ]door|runner|shutter|ride[- ]height|rear (?:suspension|height|level)|wastegate|door (?:angle|position|motor))\b/i.test(inquiry)) return;
  if (/\b(?:factory|manufacturer['’]s|allowable)\b/i.test(question) && /\b(?:time|milliseconds?|delay)\b/i.test(question)) {
    return { urgency: "UNDETERMINED", title: "Identify the applicable response-time limit",
      detail: planActuatorCheck("FACTORY_LIMIT", new Set()).explanation, sources };
  }
  if (!/\b(?:move[ds]?|rose|follow(?:ed)?|stuck|position|height|readings?|evidence|corroborat\w*|agree\w*|travel)\b/i.test(question)) return;

  if (/\b(?:one|single|first) (?:position sensor |position |sensor )?sample\b/i.test(report)
    && /\b(?:command|request|instant)\b/i.test(report) && !/\b(?:later|subsequent|more samples|complete trace)\b/i.test(report)) {
    return { urgency: "UNDETERMINED", title: "Compare the response over the test interval",
      detail: planActuatorCheck("TIMING", new Set(["SINGLE_INSTANT", "SENSOR"])).explanation, sources };
  }

  if (/\b(?:display|scanner|panel|tablet|scan tool|screen|pid)\b/i.test(report)) {
    if (/\b(?:nobody knows where|unknown (?:source|origin)|(?:source|origin) is unknown)\b/i.test(report)) {
      return { urgency: "UNDETERMINED", title: "Identify the source of each reading",
        detail: planActuatorCheck("POSITION", new Set(["UNKNOWN_LINEAGE"])).explanation, sources };
    }
    if (!uncertainty.test(report) && /\bsame (?:\w+ ){0,2}(?:sensor|pid|module parameter)\b/i.test(report)) {
      return { urgency: "UNDETERMINED", title: "Compare against an independent position observation",
        detail: planActuatorCheck("POSITION", new Set(["MIRROR"])).explanation, sources };
    }
  }

  // A statement containing just a command, or an explicitly unmeasured response.
  const commandOnly = !uncertainty.test(report) && /^(?:the )?[\w -]+ (?:requested|commanded) (?:fully )?(?:warm|cold|open|closed)[.!]?$/i.test(report);
  const missingResponse = /\b(?:no (?:travel|position|motion) measurement|nobody logged [^.!?]{0,40} or measured (?:body height|position|travel)|(?:position|travel) was (?:not measured|unrecorded))\b/i.test(report);
  const applied = /\b(?:drive was recorded|controller (?:recorded|requested|commanded))\b/i.test(report);
  if ((commandOnly || (missingResponse && applied))
    && !/\b(?:directly observed|physically measured|independent (?:camera|instrument)|later|except|however)\b/i.test(report)) {
    return { urgency: "UNDETERMINED", title: "Check the physical response to the request",
      detail: planActuatorCheck("POSITION", new Set(["TARGET"])).explanation, sources };
  }
}

export function actuatorEventGuidance(report: string, question: string, evidence: MeasurementObservation[]): ConsumerGuidance | undefined {
  return positionResult(report, question) ?? sensorComparison(report, question) ?? controlRecovery(report, question, evidence) ?? incompleteObservation(report, question);
}

// Preserve a concrete observation even when its relationship to the scan channel
// or clock still needs verification. A repeat sweep is a separate event.
export function contextualizeActuatorMethod(method: "signalOrigin" | "responseTiming", report: string, base: ConsumerGuidance): ConsumerGuidance {
  if (method === "signalOrigin") {
    const statements = report.split(/[.!]\s+/);
    const sticking = new RegExp(String.raw`\b(?:independent|external) (?:position (?:instrument|gauge)|camera) (?:separately )?(?:recorded|showed|captured) (?:the )?(${mechanism}) (?:sticking|stopping|stalled) (halfway|mid[- ]travel)\b`, "gi");
    const recordings = statements.flatMap(statement => [...statement.matchAll(sticking)].map(match => ({ statement, match })));
    if (recordings.length === 1) {
      const { statement, match } = recordings[0];
      if (!uncertainty.test(statement) && /\b(?:repeat|second|subsequent) (?:sweep|test|run)\b/i.test(statement)) {
        return { ...base, detail: `On the repeat sweep the independent recording showed the ${match[1].toLowerCase()} stopping ${match[2].toLowerCase()}. Identify what the scan value represents and compare the two on one sweep before attributing that sticking to a component.` };
      }
    }
  } else if (!uncertainty.test(report) && !changedConditions.test(report) && automatic.test(report) && addedLoad.test(report) && returned.test(report)
      && /\b(?:separate|different|unsynchronized) clocks?\b/i.test(report)
      && /\b(?:unknown offset|un(?:aligned|synchronized)|offset (?:is )?unknown)\b/i.test(report)) {
    return { ...base, detail: "The reported return to target after load was added is consistent with control action. The clocks have no established alignment, so the observations do not establish elapsed response time." };
  }
  return base;
}
