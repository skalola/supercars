import { comparableActuationEvidence } from "./physics/actuation-evidence";

const stationary = /\b(?:did not (?:move|turn|spin|rotate|open|close)|never (?:moved|turned|spun|rotated|opened|closed)|(?:stayed|remained) (?:still|stationary|unmoved)|was stationary|was not (?:moving|spinning|rotating))\b/;
const moving = /\b(?:moved|turned|spun|rotated|opened|closed|completed (?:its )?travel)\b/;
const uncertain = /\b(?:might|could have|may have|assumed|seemed|appeared|expected|whether)\b/;
const heldFeedback = /\b(?:fixed|unchanged|flat|stationary|constant|stayed at)\b/;
const noFeedbackChange = /\b(?:(?:did not|didn't) (?:change|rise|fall|increase|decrease|vary)|(?:never|has not|had not) (?:changed|risen|fallen|increased|decreased|varied))\b/;
const changingFeedback = /\b(?:changed|rose|fell|increased|decreased|varied|tracked)\b/;
const readingPair = /\bfrom\s+(-?\d+(?:\.\d+)?)\s*(rpm|mm|deg(?:rees?)?|°|%)\s+to\s+(-?\d+(?:\.\d+)?)\s*(rpm|mm|deg(?:rees?)?|°|%)(?![\w%°])/g;

function pairedReadingChanged(text: string): boolean | undefined {
  const pairs = [...text.matchAll(readingPair)];
  if (pairs.length !== 1) return;
  const [, first, firstUnit, second, secondUnit] = pairs[0];
  const unit = (value: string) => /^deg|^°$/.test(value) ? "degrees" : value;
  const before = Number(first);
  const after = Number(second);
  if (unit(firstUnit) === unit(secondUnit) && Number.isFinite(before) && Number.isFinite(after)) return before !== after;
}

/** Compare evidence channels without converting a mismatch into an identified fault. */
export function commandEvidenceComparison(turns: readonly string[]) {
  const evidence = comparableActuationEvidence(turns);
  if (!evidence) return;
  const positionObjective = /\b(?:actual|true|physical|measured) (?:position|travel|movement|speed)\b|\b(?:actually|really) (?:mov\w*|open\w*|clos\w*|spin\w*|rotat\w*|turn\w*)\b|\b(?:did|does) (?:it|the [\w-]+(?: [\w-]+)?) (?:move|open|close|spin|rotate|turn|respond)\b/.test(evidence.question);
  if (!positionObjective && !/\b(?:feedback|sensor|fault|fail(?:ed|ure)?|defective|mismatch|contradict\w*|disagree\w*|cause|at fault|working|response)\b/.test(evidence.question)) return;
  const motion = evidence.motion.filter(text => !uncertain.test(text) && !/\b(?:did not|never) (?:see|observe|show|record)\b/.test(text));
  const feedback = evidence.feedback.filter(text => !uncertain.test(text) &&
    !/\b(?:setpoint|desired (?:state|position|speed)|command status)\b/.test(text));
  const moved = motion.some(text => moving.test(text.replace(stationary, "")) || pairedReadingChanged(text) === true);
  const stayedStill = motion.some(text => stationary.test(text));
  const heldThroughEvent = feedback.some(text => heldFeedback.test(text) || noFeedbackChange.test(text));
  const signalHeld = heldThroughEvent || feedback.some(text => pairedReadingChanged(text) === false);
  const signalChanged = feedback.some(text => changingFeedback.test(text.replace(noFeedbackChange, "")) || pairedReadingChanged(text) === true);
  if (positionObjective && !evidence.motion.length && feedback.length) return {
    title: "Verify actual position or movement independently",
    detail: "The command is a request and the feedback is a reported value. Without an independent observation tied to the same event, neither establishes the mechanism's true position or movement.",
    nextChecks: ["Have a qualified technician compare the independent physical position with the specified feedback during the same documented event."],
  };
  if (moved === stayedStill || signalHeld === signalChanged) return;
  if (stayedStill && signalHeld) return {
    title: "The mechanism and feedback both stayed unchanged",
    detail: "The independent check found that no movement was observed during this event, and the reported feedback showed no change between the reported readings. That does not establish an actuator fault. The requested position may already have been satisfied, or a control, delivered-input, or mechanical condition may have prevented movement.",
    nextChecks: ["Confirm a change from the starting position was requested, then have a qualified technician verify the delivered input and mechanical response using the fitted system's documented checks."],
  };
  if (moved === signalChanged) return;
  return {
    title: moved && !heldThroughEvent
      ? "Reported feedback shows no net change across the observed movement"
      : "Reported feedback and observed movement disagree",
    detail: moved
      ? (heldThroughEvent
        ? "Independent observation shows movement during the command while reported feedback stays fixed. This supports investigating the feedback path, but does not identify a failed component."
        : "Independent readings show movement during the command, while the reported feedback has equal start and end values. Check whether the readings are time-aligned before interpreting this difference. Two equal readings do not show what happened in between.")
      : "Reported feedback changes during the command while independent observation shows the mechanism stays still. The reported feedback does not verify movement or identify a failed component.",
    nextChecks: [
      "Have a qualified technician confirm that the feedback measures the same moving part and is time-aligned with the independent observation.",
      "Use the fitted system's documented checks to compare the sensor signal with the reported value.",
    ],
  };
}
