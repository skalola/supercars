import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { repairOperations } from "./repair-operations";

const sideWindow = /\b(?:(?:power|side|passenger(?: side)?|driver(?:['’]s| side)?|(?:front|rear|back)(?: (?:left|right|passenger|driver))?) window|window (?:motor|regulator|switch|button))s?\b/i;
const windowFault = /\b(?:stuck|dead|inoperative|bind\w*|slow\w*|stopped (?:moving|working)|(?:isn['’]t|not) (?:moving|working)|(?:won['’]t|doesn['’]t|will not) (?:work|move|open|close|roll|go)|(?:one[- ]touch|auto[- ](?:up|down)) (?:stopped|fails?|won['’]t|doesn['’]t))\b/i;
const singleControl = /\b(?:works?|moves?|goes (?:up|down)) (?:from|with|using) (?:only )?[^.!?]{1,45}\b(?:switch|button)\b[^.!?]{0,22}\bbut (?:not|won['’]t|doesn['’]t)\b|\bonly works? (?:from|with|using)\b[^.!?]{0,35}\b(?:switch|button)\b/i;
const bothControlsFail = /\b(?:neither (?:switch|button) works|both (?:switches|buttons) (?:fail|do not work|don['’]t work)|(?:won['’]t move|doesn['’]t move|fails?) (?:from|with) (?:either|both) (?:switch(?:es)?|buttons?))\b/i;
const automaticOperation = /\b(?:one[- ]touch|auto[- ](?:up|down))\b/i;
const manualTravelWorks = /\b(?:moves?|works?|goes (?:up|down)) (?:manually|(?:if|when) (?:i |you )?hold (?:it|the (?:switch|button)))\b|\bmanual (?:travel|operation) works\b/i;
const doorLockComplaint = /\b(?:door locks?\b[^.!?]{0,35}\b(?:stuck|jammed|won['’]t|doesn['’]t|not working|stopped working|fails?)|door (?:won['’]t|doesn['’]t) (?:un)?lock)\b/i;
const { mitsubishiWindowControls, mitsubishiWindowAuto, stellantisFrontWindowCircuit, gmWindowTravel } = mechanic100Sources;

export function getCabinElectricalGuidance(message: string): ConsumerGuidance | undefined {
  if (doorLockComplaint.test(message)) {
    const { title: label, href } = mechanic100Sources.hondaDoorActuator;
    return {
      urgency: "UNDETERMINED",
      title: "Separate a door-lock command fault from a stuck latch",
      detail: "If only one door fails from both the remote and the interior switch, the actuator, door wiring, or latch is a useful lead. If several doors fail together, start with the shared controls or electrical supply.",
      nextChecks: ["While parked, note which doors respond to the remote and interior switch and whether the lock moves but the door stays shut. If the door will not latch securely, leave the vehicle parked until it is repaired."],
      repairPaths: [repairOperations["replace-door-lock-actuator"].guidance],
      question: "Does one door fail or do several, and does it respond to the interior switch?",
      sources: [{ label, href }],
    };
  }
  if (!sideWindow.test(message) || !windowFault.test(message)) return undefined;
  const matched = message.split(/[.!?]+/).findLast((clause) => singleControl.test(clause) || bothControlsFail.test(clause));
  const oneTouchOnly = automaticOperation.test(message) && manualTravelWorks.test(message);
  if (oneTouchOnly) return {
    urgency: "UNDETERMINED",
    title: "Check the one-touch window function separately",
    detail: "The glass still moves when you hold the switch. One-touch operation can depend on learned travel and the window’s ability to move freely.",
    nextChecks: ["Use the owner’s manual for this vehicle’s initialization guidance. If the glass binds, reverses unexpectedly, or sits crooked, stop cycling it and have the glass and guide inspected."],
    sources: [mitsubishiWindowAuto, gmWindowTravel].map(({ title: label, href }) => ({ label, href })),
  };
  if (matched && singleControl.test(matched)) return {
    urgency: "UNDETERMINED",
    title: "Check the control path for the switch that failed",
    detail: "Movement from one control shows that the window can travel in that direction during the comparison. The window lock, switch input, or its wiring can affect the other control.",
    nextChecks: ["Check the window lock setting and tell the shop which switch worked in the same direction. Ask it to verify the failed switch input and its wiring before choosing a part."],
    sources: [mitsubishiWindowControls, stellantisFrontWindowCircuit].map(({ title: label, href }) => ({ label, href })),
  };
  return {
    urgency: "UNDETERMINED",
    title: "Compare the controls for the window that stopped moving",
    detail: matched
      ? "Failure from both controls calls for checking what they share. The shop can verify the command and electrical supply, then separate a motor fault from glass or regulator binding."
      : "A window can fail because the request never reaches the drive, the drive loses power, or the glass or regulator binds.",
    nextChecks: [matched
      ? "Tell the shop whether other windows work and whether the glass was slow, crooked, or noisy beforehand. Keep hands clear of the glass and leave door disassembly to the shop."
      : "While parked, check the window lock and the vehicle’s required power mode. If the glass binds, sits crooked, or makes a grinding sound, stop cycling it and have the window inspected."],
    question: matched ? undefined : "Does it fail in the same direction from both the driver’s switch and the switch on that door, if fitted?",
    sources: [mitsubishiWindowControls, gmWindowTravel].map(({ title: label, href }) => ({ label, href })),
  };
}
