import { WorkshopComparisonControls } from "./workshop-comparison-controls";
import { workshopEventOrder, type EventTime } from "./workshop-event-order";
import { otherThermometerLocation, ventThermometerComparison } from "./vent-thermometer-comparison";
import { hvacSources } from "./hvac-sources";

const intervention = /^(?:(?:in the (?:bay|shop)|at idle|while stationary|with the vehicle stationary|with engine speed and controls (?:held )?fixed),? )?(?:(?:adding|applying|directing|increasing) (?:external |additional |extra )?(?:airflow|air) (?:across|through|at) the condenser|(?:(?:we|i|the shop) )?(?:aimed|pointed|directed|ran|blew) (?:a|an|the) (?:external |shop |floor |portable )?fan (?:at|across|through) the condenser)\b[, ]*/;
const highSide = /^(?:(?:the )?(?:high[- ]side|head|discharge) pressure (?:fell|dropped|decreased|went down|came down)|(?:brings?|brought|drove) (?:the )?(?:high[- ]side|head|discharge) pressure down)$/;
const coldVent = /^(?:(?:the )?(?:center[- ]|centre[- ])?vent(?: air| temperature)? (?:got|gets|became|was) (?:cooler|colder)|(?:the )?(?:center[- ]|centre[- ])?(?:vent|outlet) temperature (?:fell|dropped|decreased))$/;
const higherPressure = /^(?:the )?(?:high[- ]side|head|discharge) pressure (?:rose|increased|went up)$/;
const warmerVent = /^(?:the )?(?:center[- ]|centre[- ])?vent(?: air| temperature)? (?:rose|increased|got warmer|became warmer)$/;
const noChange = /^(?:(?:the )?(?:high[- ]side|head|discharge) pressure|(?:the )?(?:vent|outlet)(?: temperature| air)?) (?:stayed (?:the same|unchanged)|did not change|didn't change)$/;
const complaint = /^(?:at idle (?:the |my )?a\/c vent was warm|(?:my|our|the) (?:a\/c|ac|air conditioning) (?:gets|is|goes|was) warm (?:at idle|at a stop|in (?:traffic|the queue))|(?:it )?cools (?:on the move|when moving|at speed))$/;
type AirflowReading = "vent" | "head";
const touch = /^(?:(?:i|we) (?:only )?(?:felt|checked|judged) (?:the )?(?:(?:centre|center) )?(?:vents?|vent air|outlet air)(?: (?:with (?:my|our|a) hand|by (?:hand|touch|feel)))?|(?:the )?(?:vent|outlet)(?: air)? (?:only )?felt (?:cooler|colder|warm|warmer|cold|cool)(?: (?:by|to the) touch)?)$/;
const noProbe = /^(?:(?:i|we) (?:had|used) )?no (?:temp(?:erature)? probe|thermometer)$/;
const instrument = /^(?:(?:nobody|no one) (?:had|used|put) (?:a )?|(?:we|i) (?:had no |didn't have a |did not have a )|no )(?:thermometer|temperature probe) (?:in|at) (?:the )?(?:center |centre )?(?:vents?|outlet)$/;
const missingField = /^(?:(?:we|i) (?:did not|didn't|couldn't|could not|never) (?:measure|log|record|check)|(?:nobody|no one) (?:measured|logged|recorded|checked)) (?:the )?(.+)$/;
const noReading = /^(?:the )?(.+?) (?:wasn't|was not|was never) (?:measured|logged|recorded|checked)$|^no (.+?) (?:reading|measurement)(?: was (?:taken|recorded))?$/;

export function missingAirflowReading(text: string): AirflowReading | undefined {
  if (instrument.test(text)) return "vent";
  const missing = missingField.exec(text) ?? noReading.exec(text);
  const field = missing?.[1] ?? missing?.[2];
  if (/^(?:(?:center|centre) )?(?:vent|outlet)(?: air)? (?:temperature|temp)$/.test(field ?? "")) return "vent";
  if (/^(?:head|high[- ]side|discharge) pressure$/.test(field ?? "")) return "head";
}

const commonFanState = /^(?:the |our )?(?:extra |external |shop |portable )?(?:condenser fan|fan (?:at|across) the condenser) (?:was|stayed|remained) (?:already )?(on|off|running|blowing|stopped) (?:for|during|throughout) both (?:samples|readings|measurements|runs|checks)$/;
const pressureAndVentLog = /^(?:i|we) (?:wrote down|recorded|logged) (?:two |both )?(?:vent temperatures? and (?:two |both )?(?:head|discharge|high-side) pressures?|(?:head|discharge|high-side) pressures? and (?:two |both )?vent temperatures?)$/;

// A later sentence may date the intervention relative to readings listed
// earlier on the card. Only reorder a single, explicitly dated fan action.
function airflowTimeline(statements: string[]) {
  let time: EventTime | undefined;
  let bound: ReturnType<typeof workshopEventOrder>["bound"];
  let action: string | undefined;
  let commonState: "on" | "off" | undefined;
  const readings: string[] = [];
  for (const statement of statements) {
    if (time === "uncertain" && statement === "the airflow change was between the readings") {
      time = "between";
      continue;
    }
    const same = commonFanState.exec(statement);
    if (same) {
      const state = same[1] === "off" || same[1] === "stopped" ? "off" : "on";
      if (commonState && commonState !== state) return;
      commonState = state;
      continue;
    }
    const entry = workshopEventOrder(statement);
    if (entry.time && intervention.exec(entry.action)?.[0] === entry.action) {
      if (action) return;
      action = entry.action;
      time = entry.time;
      bound = entry.bound;
    } else {
      readings.push(statement);
    }
  }
  if (commonState && (action || readings.some(s => intervention.test(s)))) return;
  return { time, bound, commonState, statements: action ? [action, ...readings] : readings };
}

export function condenserAirflowComparison(statements: string[]) {
  const timeline = airflowTimeline(statements);
  if (!timeline) return;
  let applied = false, ventByTouch = false;
  const unmeasured = new Set<AirflowReading>();
  let lastWasVent = false;
  let otherLocation: string | undefined;
  let instrumentResult: ReturnType<typeof ventThermometerComparison>;
  const controls = new WorkshopComparisonControls("airflow");
  type Trend = "rose" | "fell" | "stayed unchanged";
  let head: Trend | undefined, vent: Trend | undefined;
  for (const line of timeline.statements) {
    if (!applied && complaint.test(line)) continue;
    if (timeline.commonState && pressureAndVentLog.test(line)) continue;
    if (controls.record(line, applied && !timeline.time && !(head && vent))) continue;
    const action = intervention.exec(line);
    if (action && applied || !action && !applied && !timeline.commonState) return;
    if (action) applied = true;
    const outcome = line.slice(action?.[0].length ?? 0).replace(/^and /, "");
    if (!outcome) continue;
    const location = otherThermometerLocation(outcome);
    if (location) {
      otherLocation = location;
      lastWasVent = false;
      continue;
    }
    for (const field of outcome.split(/(?<!before),? and (?!after\b)|, /)) {
      const reported = ventThermometerComparison(field, lastWasVent && !otherLocation);
      lastWasVent = touch.test(field.replace(/^(?:i|we) thought (?:that )?/, ""));
      if (reported) {
        if (instrumentResult || (vent && vent !== reported.trend)) return;
        instrumentResult = reported;
        vent = reported.trend;
        continue;
      }
      if (lastWasVent) {
        ventByTouch = true;
        continue;
      }
      if (ventByTouch && noProbe.test(field)) {
        unmeasured.add("vent");
        continue;
      }
      const missing = missingAirflowReading(field);
      if (missing) {
        unmeasured.add(missing);
        continue;
      }
      if (highSide.test(field) && head === undefined) head = "fell";
      else if (coldVent.test(field) && vent === undefined) vent = "fell";
      else if (higherPressure.test(field) && head === undefined) head = "rose";
      else if (warmerVent.test(field) && vent === undefined) vent = "rose";
      else if (noChange.test(field)) {
        if (/pressure/.test(field) && head === undefined) head = "stayed unchanged";
        else if (!/pressure/.test(field) && vent === undefined) vent = "stayed unchanged";
        else return;
      } else return;
    }
  }
  if (!applied && !timeline.commonState) return;
  const source = hvacSources.hellaCoolingCapacity;
  const sources = [{ label: source.title, href: source.href }];
  if (timeline.commonState) {
    const trends = [head && `High-side pressure ${head}.`, vent && `Vent temperature ${vent}.`].filter(Boolean).join(" ");
    const state = timeline.commonState === "on" ? "running" : "off";
    return { title: "Compare readings across an airflow change",
      detail: [trends, `The condenser fan was ${state} for both samples. The readings do not establish the effect of switching the fan on.`].filter(Boolean).join(" "),
      question: "Under the same operating conditions, how did high-side pressure and vent temperature change from before to after extra airflow was applied?", sources };
  }
  if (timeline.time && timeline.time !== "between") {
    const trends = [head && `High-side pressure ${head}.`, vent && `Vent temperature ${vent}.`].filter(Boolean).join(" ");
    if (timeline.time === "after" || timeline.time === "before") return {
      title: "The readings do not bracket the airflow change",
      detail: [trends, `The fan was applied ${timeline.time} both readings. This pair cannot isolate the effect of adding condenser airflow.`].filter(Boolean).join(" "), sources };
    const conflicting = timeline.time === "conflicting";
    return { title: "Establish when airflow changed",
      detail: [trends, conflicting ? "The reported timing conflicts." : (timeline.bound === "after-first" ? "Airflow was added after the first reading. Its timing relative to the second reading is unclear." : "Airflow was added before the second reading. Its timing relative to the first reading is unclear.")].filter(Boolean).join(" "),
      question: conflicting ? "Which reading was taken before the fan was applied and which was taken afterward?" : "Was the fan applied between the two readings?",
      confirmation: conflicting ? undefined : "the airflow change was between the readings", sources };
  }
  if ((head && unmeasured.has("head")) || (vent && unmeasured.has("vent"))) {
    const channel = head && unmeasured.has("head") ? "high-side pressure" : "vent temperature";
    return { title: "Clarify the measurement record", detail: `The report describes a change in ${channel} and says it was unmeasured.`,
      question: `Was ${channel} actually measured during this airflow test, and what did the instrument show?`, sources };
  }
  const observations = [otherLocation && `The probe was at the ${otherLocation}.`, ventByTouch && "The vent was assessed by touch.", unmeasured.has("vent") && "Vent temperature was not measured.", unmeasured.has("head") && "High-side pressure was not measured.", head && `High-side pressure ${head}.`, instrumentResult?.detail ?? (vent && `Vent temperature ${vent}.`)].filter(Boolean).join(" ");
  const conditions = controls.describe();
  if (conditions.detail) return { title: "Repeat the airflow comparison under matched conditions",
    detail: [observations, conditions.detail, "The readings cannot isolate the effect of added airflow."].filter(Boolean).join(" "),
    question: `What happened to high-side pressure and vent temperature when only condenser airflow changed and the ${conditions.changed} stayed constant?`, ...conditions.clarification, sources };
  if (unmeasured.size || ((ventByTouch || otherLocation) && !vent)) {
    const required = !head && !vent ? "high-side pressure and vent temperature"
      : !vent ? "vent temperature" : "high-side pressure";
    return { title: "Complete the airflow test", detail: observations,
      question: `Can the shop repeat the comparison at the same A/C settings and record how ${required} changes with added airflow?`, sources };
  }
  if (head === undefined || vent === undefined) return { title: "Check the response to condenser airflow", detail: [observations, "Compare the readings under the same A/C settings during the airflow test."].filter(Boolean).join(" "),
    question: head === undefined && vent === undefined ? "How did high-side pressure and vent temperature change when external airflow was applied?"
      : head === undefined ? "What happened to high-side pressure during the airflow test?" : "How did vent temperature change during the airflow test?", sources };
  if (head !== "fell" || vent !== "fell") return { title: "The airflow test did not show a paired improvement", detail: observations + " This comparison alone cannot isolate a condenser airflow fault. Compare both pressures and vent temperature at the specified operating conditions before deciding on refrigerant or parts.", sources };
  return { title: "Check condenser airflow at low vehicle speed", detail: (instrumentResult ? instrumentResult.detail + " " : "") + "Added airflow lowered both high-side pressure and vent temperature. Check actual fan operation, speed and direction against fan command, and inspect the condenser for blocked airflow. This test alone establishes neither refrigerant quantity nor a failed fan.", sources };
}
