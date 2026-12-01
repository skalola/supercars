import type { ConsumerGuidance } from "./consumer-guidance";
import { normalizeDiagnosticWording } from "./diagnostic-wording";

export type PendingVehicleCheck = "BATTERY_TESTS" | "VENT_TEMPERATURES";

const twoVents = /\b(?:both sides|all (?:the )?vents|same on both sides)\b[^.!?]{0,22}\b(?:warm|hot)\b|\b(?:warm|hot)\b[^.!?]{0,22}\b(?:both sides|all (?:the )?vents)\b/i;
const unevenVents = /\b(?:one side|only (?:the )?(?:driver(?:'s)?|passenger) side)\b[^.!?]{0,22}\b(?:warmer|warm|hot)\b|\b(?:driver(?:'s)?|passenger) side\b[^.!?]{0,15}\b(?:is |blows )?warmer\b/i;
const batteryTest = /\b(?:battery|alternator|charging system)\b[^.!?]{0,36}\b(?:passed|failed|test(?:ed|s)? (?:good|bad|normal))\b/i;
const chargeSource = { label: "Toyota example of starting, charging, and parked-current testing", href: "https://static.nhtsa.gov/odi/inv/2021/INRD-PE21005-17157.pdf#page=8" };
const ventSource = { label: "Mazda example of diagnosing uneven vent temperatures", href: "https://static.nhtsa.gov/odi/tsbs/2020/MC-10170816-0001.pdf" };

export function reportsVehicleCheck(check: PendingVehicleCheck, rawMessage: string) {
  const message = normalizeDiagnosticWording(rawMessage);
  return check === "BATTERY_TESTS" ? batteryTest.test(message) : twoVents.test(message) || unevenVents.test(message);
}

type CheckProgress = Pick<ConsumerGuidance, "detail" | "question" | "pendingCheck" | "sources"> & { nextChecks?: readonly string[] };

export function getVehicleCheckProgress(system: string, message: string): CheckProgress | undefined {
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
