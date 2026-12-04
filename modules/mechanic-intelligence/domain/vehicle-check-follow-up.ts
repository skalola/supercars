import type { ConsumerGuidance } from "./consumer-guidance";
import { hasReportedBatteryVoltage } from "./battery-measurement-guidance";
import { hasReportedVentTemperature, unevenVentSource as ventSource } from "./hvac-measurement-guidance";
import { normalizeDiagnosticWording } from "./diagnostic-wording";
import { getMisfireCheckProgress, getTransmissionCheckProgress, reportsMisfireCheck, reportsTransmissionCheck } from "./powertrain-check-follow-up";
import { getDieselCheckProgress, getEvCheckProgress, reportsDieselCheck, reportsEvCheck } from "./diesel-ev-check-follow-up";
import { getWeakAirflowProgress } from "./hvac-airflow-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";

export type PendingVehicleCheck = "BATTERY_TESTS" | "VENT_TEMPERATURES" | "BRAKE_INSPECTION" | "COOLING_OBSERVATION" | "MISFIRE_TEST_RESULTS" | "TRANSMISSION_OBSERVATION" | "DIESEL_WARNING" | "EV_CHARGING_RESULT";

const twoVents = /\b(?:both sides|all (?:the )?vents|same on both sides)\b[^.!?]{0,22}\b(?:warm|hot)\b|\b(?:warm|hot)\b[^.!?]{0,22}\b(?:both sides|all (?:the )?vents)\b/i;
const unevenVents = /\b(?:one side|only (?:the )?(?:driver(?:'s)?|passenger) side)\b[^.!?]{0,22}\b(?:warmer|warm|hot)\b|\b(?:driver(?:'s)?|passenger) side\b[^.!?]{0,15}\b(?:is |blows )?warmer\b/i;
const batteryTest = /\b(?:battery|alternator|charging system)\b[^.!?]{0,36}\b(?:passed|failed|test(?:ed|s)? (?:good|bad|normal))\b/i;
const chargeSource = { label: "Toyota example of starting, charging, and parked-current testing", href: "https://static.nhtsa.gov/odi/inv/2021/INRD-PE21005-17157.pdf#page=8" };
const brakeSource = { label: "Nissan example of brake noise and rotor measurements", href: "https://static.nhtsa.gov/odi/tsbs/2023/MC-10233827-0001.pdf#page=4" };
const coolingSource = { label: "Honda example of checking cooling fans and coolant level", href: "https://techinfo.honda.com/rjanisis/pubs/OM/AH/AT902626IOM/enu/details/131293047-15886.html" };
const coolantLossSource = { label: "Detroit Diesel example of tracing coolant loss", href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10189088-9999.pdf#page=5" };
const padResult = /\b(?:brake )?pads?\b[^.!?]{0,30}\b(?:within spec|passed|look(?:s)? fine|checked out|worn down|worn out|below (?:the )?(?:minimum|spec)|metal on metal)\b/i;
const brakePulsation = /\b(?:pedal\s+(?:pulsat\w*|pulses?|pulsing|vibrat\w*)|pulsation\s+(?:in|at|through)\s+(?:the )?pedal|pulses? through (?:the )?pedal)\b/i;
const drumBrakeNoise = /\b(?:drum brakes?|brake drums?)\b[^.!?]{0,40}\b(?:grind\w*|scrap\w*|noise)\b|\b(?:grind\w*|scrap\w*)\b[^.!?]{0,36}\b(?:drum brakes?|brake drums?)\b/i;
const coolantDrop = /\b(?:los(?:es|ing) coolant|coolant (?:level )?(?:(?:is|was) )?(?:low|leaks?|keeps dropping|drops|went down|below (?:the )?(?:min(?:imum)?|low))|(?:reservoir|expansion tank)\s+(?:(?:is|was) )?(?:low|empty|below (?:the )?min(?:imum)?)|puddle of coolant)\b/i;
const coolantSteady = /\b(?:coolant|reservoir)(?: level)?\s+(?:(?:is|was) )?(?:steady|stays (?:steady|level)|at (?:the )?max(?:imum)?|at the same level|unchanged)\b/i;
const trafficHeat = /\b(?:temperature|gauge)\s+(?:rises|climbs|creeps up)\s+(?:at idle|in traffic|when stopped)|\b(?:only|mostly) (?:at idle|in traffic|when stopped)\b/i;
const normalMoving = /\b(?:cools? down|comes? down|falls?|goes? back (?:to normal|down))\s+(?:once|when|while)\s+(?:i(?:'m| am) |it(?:'s| is) |we(?:'re| are) )?(?:mov\w*|driv\w*)\b/i;
const hotAtSpeed = /\b(?:temperature|gauge)\s+(?:rises|climbs|creeps up)\s+(?:at (?:road|highway) speed|on the highway|while driving)|\b(?:also (?:gets|runs) hot|still (?:gets|runs) hot)\s+(?:at speed|on the highway|while driving)\b/i;
const fanNotSeen = /\b(?:cooling |radiator )?fans? (?:never (?:came|comes) on|(?:was|is) not running|didn't come on|doesn't come on)\b/i;
const fanObservation = /\b(?:cooling |radiator )?fans? (?:never (?:came|comes) on|(?:was|is) not running|didn't come on|doesn't come on|runs?|was running|came on)\b/i;
const worseningBrake = /\b(?:pedal\s+(?:went|goes|sank|sinks)\s+(?:all the way )?to (?:the )?floor|no resistance (?:in|at|from) (?:the )?(?:brake )?pedal|takes? longer to stop|braking is weaker)\b/i;
const contextualOverheating = /\b(?:(?:gauge|needle|temperature)\b[^.!?]{0,23}\b(?:hit|reached|is(?: now)? in|went into) (?:the )?red|(?:now )?it(?:'s| is) in the red|steam\s+(?:now\s+)?(?:under|from)\s+(?:the )?hood)\b/i;

export function reportsVehicleCheck(check: PendingVehicleCheck, rawMessage: string) {
  const message = normalizeDiagnosticWording(rawMessage);
  switch (check) {
    case "BATTERY_TESTS": return batteryTest.test(message) || hasReportedBatteryVoltage(rawMessage);
    case "VENT_TEMPERATURES": return twoVents.test(message) || unevenVents.test(message) || hasReportedVentTemperature(rawMessage);
    case "BRAKE_INSPECTION": return padResult.test(message) || brakePulsation.test(message) || worseningBrake.test(message);
    case "COOLING_OBSERVATION": return [coolantDrop, coolantSteady, trafficHeat, normalMoving, hotAtSpeed, fanObservation, contextualOverheating].some((pattern) => pattern.test(message));
    case "MISFIRE_TEST_RESULTS": return reportsMisfireCheck(message);
    case "TRANSMISSION_OBSERVATION": return reportsTransmissionCheck(message);
    case "DIESEL_WARNING": return reportsDieselCheck(message);
    case "EV_CHARGING_RESULT": return reportsEvCheck(message);
  }
}

type CheckProgress = Partial<Pick<ConsumerGuidance, "detail" | "question" | "nextChecks">> & Pick<ConsumerGuidance, "pendingCheck" | "sources">;

export function hasContextualSafetyChange(system: "brakes" | "cooling", message: string, followUp?: string) {
  if (!followUp) return false;
  if (system === "brakes") return /\bbrak\w*\b/i.test(message) && worseningBrake.test(followUp);
  return /\b(?:coolant|temperature|radiator|cooling)\b/i.test(message) && contextualOverheating.test(followUp);
}

export function getVehicleCheckProgress(system: string, message: string): CheckProgress | undefined {
  if (system === "diesel") return {
    sources: [], ...getDieselCheckProgress(message), pendingCheck: "DIESEL_WARNING",
  };
  if (system === "high-voltage") return {
    sources: [], ...getEvCheckProgress(message), pendingCheck: "EV_CHARGING_RESULT",
  };
  if (system === "transmission") return {
    sources: [], ...getTransmissionCheckProgress(message), pendingCheck: "TRANSMISSION_OBSERVATION",
  };
  if (system === "engine-combustion" && /\bmisfir\w*\b/i.test(message)) return {
    sources: [], ...getMisfireCheckProgress(message), pendingCheck: "MISFIRE_TEST_RESULTS",
  };
  if (system === "brakes") {
    if (drumBrakeNoise.test(message)) {
      const { title: label, href } = mechanic100Sources.hyundaiDrumInspection;
      return {
        detail: "Grinding from a service drum brake calls for checking the shoes, drum, and return hardware. A noise that continues after the pedal is released is a separate clue.",
        nextChecks: ["Arrange a brake inspection. Tell the shop whether the sound is heard only when braking or continues after you release the pedal."],
        pendingCheck: "BRAKE_INSPECTION",
        sources: [{ label, href }],
      };
    }
    const pads = message.split(/[.!?;]/).filter((part) => padResult.test(part) && !/\b(?:not|never|haven't|hasn't)\b/i.test(part)).at(-1);
    if (pads && /\b(?:worn (?:out|down)|below (?:the )?(?:minimum|spec)|metal on metal)\b/i.test(pads)) return {
      detail: "Reported pad wear gives the shop a finding to verify alongside the noise or change in braking.",
      nextChecks: ["Ask the shop to verify the pads against the vehicle’s wear limit and inspect the rotors and hardware before choosing parts."],
      pendingCheck: "BRAKE_INSPECTION",
      sources: [brakeSource],
    };
    if (brakePulsation.test(message)) return {
      detail: "Pulsation through the brake pedal gives the shop a more specific symptom to check.",
      nextChecks: ["Ask the shop to measure rotor thickness variation and runout against the vehicle’s specifications and inspect brake and hub hardware before deciding what needs replacement."],
      pendingCheck: "BRAKE_INSPECTION",
      sources: [brakeSource],
    };
    if (pads && /\b(?:grind\w*|scrap\w*)\b/i.test(message)) return {
      detail: "The reported pad inspection narrows the follow-up while the grinding still needs to be located.",
      nextChecks: ["Ask the shop to locate the noise at the brakes and inspect the rotor surfaces, caliper hardware, and nearby shields. Share which pads were measured and what the inspection found."],
      pendingCheck: "BRAKE_INSPECTION",
      sources: [brakeSource],
    };
    if (/\b(?:grind\w*|scrap\w*)\b/i.test(message)) return {
      detail: "Grinding during braking is worth a prompt inspection even when the pedal still feels normal.",
      pendingCheck: "BRAKE_INSPECTION",
      sources: [brakeSource],
    };
  }

  if (system === "cooling") {
    if (coolantDrop.test(message) && coolantSteady.test(message)) return {
      detail: "The coolant observations disagree. Compare readings only when the engine is fully cool and parked in the same conditions.",
      question: "On fully cold checks, is the level falling or staying at the same mark?",
      pendingCheck: "COOLING_OBSERVATION",
      sources: [coolingSource],
    };
    if (coolantDrop.test(message)) return {
      detail: "A reported low level or coolant loss makes checking the cold level and tracing a possible leak the first steps.",
      nextChecks: ["Keep hot caps closed. Share where you saw the leak and how the cold level changed. Ask the shop to check the system and cap for leaks using the manufacturer’s test procedure."],
      sources: [coolingSource, coolantLossSource],
    };
    if (fanNotSeen.test(message)) return {
      detail: "The fan observation helps the shop decide what to test. A fan’s operating conditions vary by vehicle.",
      nextChecks: ["Tell the shop when the temperature was climbing and that you did not see the fan run. Ask it to check the fan command, power supply and fan operation. Keep clear of fans and avoid running the engine to reproduce the problem."],
      pendingCheck: "COOLING_OBSERVATION",
      sources: [coolingSource],
    };
    if (trafficHeat.test(message) && normalMoving.test(message) && !hotAtSpeed.test(message)) return {
      detail: "Temperature rising in traffic and falling once moving makes low-speed airflow a useful first lead.",
      nextChecks: ["Based on what you already observed, ask the shop to check whether the cooling fans are being commanded and running and whether airflow through the radiator is blocked. Keep clear of fans and leave hot caps closed."],
      pendingCheck: "COOLING_OBSERVATION",
      sources: [coolingSource],
    };
    if (hotAtSpeed.test(message)) return {
      detail: "Heat that also builds at road speed calls for a wider cooling-system check.",
      nextChecks: ["Share whether the temperature rises at idle as well. Ask the shop to check the actual coolant-temperature reading, coolant circulation, and radiator condition against the vehicle’s service information."],
      pendingCheck: "COOLING_OBSERVATION",
      sources: [coolingSource],
    };
    return {
      detail: "Temperature changes and a falling coolant level are separate clues. Use observations from trips you already took.",
      pendingCheck: "COOLING_OBSERVATION",
      sources: [coolingSource],
    };
  }

  if (system === "starting-charging" && /\b(?:overnight|after parking|while parked|parasitic draw)\b/i.test(message)) {
    const results = message.split(/[.!?;]|\bbut\b|\band\s+(?=(?:the\s+)?(?:battery|alternator|charging system)\s+(?:has|had|did|was|tested|passed|failed|test)\b)/i);
    const result = (target: RegExp) => results.filter((part) => target.test(part) && batteryTest.test(part)
      && !/\b(?:not|never|didn't|hasn't)\b/i.test(part)).at(-1);
    const battery = result(/\bbattery\b/i);
    const charging = result(/\b(?:alternator|charging system)\b/i);
    const failed = /\b(?:failed|test(?:ed|s)? bad)\b/i;
    if ((battery && failed.test(battery)) || (charging && failed.test(charging))) return {
      detail: "A reported test failure gives the shop a result to verify before investigating overnight draw.",
      nextChecks: ["Ask for the test printout and which part of the battery or charging-system test failed. Have the technician verify the failed condition and its cause before choosing any replacement."],
      sources: [chargeSource],
    };
    if (battery && charging) return {
      detail: "Passing battery and charging tests shifts attention to what happens while the vehicle is parked.",
      nextChecks: ["Ask for a parked-current test after the modules go to sleep, using the waiting period and current limit for your vehicle. Mention accessories and recent electrical work that might keep a circuit awake."],
      sources: [chargeSource],
    };
    return {
      detail: "An overnight loss needs the battery condition and charging system checked before the shop can isolate parked-current draw.",
      question: battery ? "What did the charging-system test show?" : charging ? "What did the battery test show?" : undefined,
      pendingCheck: "BATTERY_TESTS",
      sources: [chargeSource],
    };
  }

  if (system === "hvac") {
    const weakAirflow = getWeakAirflowProgress(message);
    if (weakAirflow) return weakAirflow;
    const allWarm = twoVents.test(message);
    const uneven = unevenVents.test(message);
    if (allWarm && uneven) return {
      detail: "The vent readings point in different directions.",
      question: "At the same temperature setting, is one side warmer than the other or are both sides equally warm?",
      pendingCheck: "VENT_TEMPERATURES",
      sources: [ventSource],
    };
    if (uneven || allWarm) return {
      detail: uneven ? "Different left and right temperatures narrow the next test." : "Warm air from both sides points to a system-wide check.",
      nextChecks: [uneven
        ? "Ask the shop to compare the left and right temperature settings and check temperature-door response and A/C performance before replacing an actuator."
        : "Ask for an A/C performance check and a refrigerant leak check if indicated. Share whether it behaves differently at idle and on the road."],
      sources: [ventSource],
    };
    if (/\b(?:(?:strong|normal|good) airflow|airflow (?:is |feels )?(?:strong|normal|good))\b/i.test(message)) return {
      detail: "With normal airflow, the next useful clue is whether the two sides reach the same temperature.",
      pendingCheck: "VENT_TEMPERATURES",
      sources: [],
    };
  }
  return undefined;
}
