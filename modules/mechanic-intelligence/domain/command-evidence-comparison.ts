import { comparableActuationEvidence } from "./physics/actuation-evidence";

const stationary = /\b(?:did(?: not|n't|n’t) (?:move|budge|shift|turn|spin|rotate|open|close)|never (?:moved|budged|shifted|turned|spun|rotated|opened|closed|left (?:its |the )?(?:starting |initial )?position)|(?:stayed|remained) (?:still|stationary|unmoved|retracted|extended|open|closed|shut|aligned (?:with|to) (?:its |the )?(?:starting|initial) (?:mark|line))|was stationary|was not (?:moving|spinning|rotating))\b/;
const moving = /\b(?:moved|moves? to|turned|spun|rotated|opened|closed|(?:full|complete) lift|complete(?:d|s)? (?:its |the )?(?:normal |full )?(?:travel|stroke)|(?:reached|went to) (?:the |its )?(?:physical )?(?:stop|end of travel))\b/;
const negatedMotion = /\b(?:not|never|couldn't|couldn’t|impossible to) (?:actually |have |have actually )?(?:moved|turned|spun|rotated|opened|closed|reached|went to|complete(?:d|s)?|(?:full|complete) lift)\b/g;
const uncertain = /\b(?:might|could have|may have|assumed|seemed|appeared|expected|whether)\b|^\s*(?:if|assuming|suppose)\b/;
const heldFeedback = /\b(?:fixed|unchanged|flat|stationary|constant|(?:stayed|remained) at|continues? to report|still reports?)\b/;
const noFeedbackChange = /\b(?:(?:did not|didn't|didn’t) (?:change|rise|fall|increase|decrease|vary|advance|jump|go to)|(?:never|has not|had not) (?:changed|risen|fallen|increased|decreased|varied|advanced|jumped|went to))\b/;
const changingFeedback = /\b(?:changed|rose|fell|climb(?:ed|s)?|increased|decreased|varied|tracked|advanced|jumped|went to)\b/;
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

function uniquePercentage(text: string) {
  const values = [...new Set([...text.matchAll(/\b(\d+(?:\.\d+)?)\s*%/g)].map(match => Number(match[1])))];
  return values.length === 1 && values[0] >= 0 && values[0] <= 100 ? values[0] : undefined;
}

function namedPosition(text: string) {
  const states = [...new Set([...text.matchAll(/\b(?:(?:half|partly|fully) (?:open|closed|shut)|(?:open|closed|shut) position|retracted|extended)\b/g)]
    .map(match => match[0]))];
  return states.length === 1 ? states[0] : undefined;
}

/** Compare evidence channels without converting a mismatch into an identified fault. */
export function commandEvidenceComparison(turns: readonly string[]) {
  const evidence = comparableActuationEvidence(turns);
  if (!evidence) return;
  const positionObjective = /\b(?:actual|true|physical|measured) (?:position|travel|movement|speed)\b|\b(?:actually|really) (?:mov\w*|open\w*|clos\w*|spin\w*|rotat\w*|turn\w*)\b|\b(?:did|does) (?:it|the [\w-]+(?: [\w-]+)?) (?:move|open|close|spin|rotate|turn|respond)\b|\b(?:tell whether|say|confirm|establish|show|prove) (?:that )?(?:[a-z-]+ ){0,4}(?:moved|opened|closed|rotated|responded)\b/.test(evidence.question);
  if (!positionObjective && !/\b(?:feedback|sensor|fault|fail(?:ed|ure)?|defective|mismatch|contradict\w*|disagree\w*|cause|at fault|working|response)\b/.test(evidence.question)) return;
  const motion = evidence.motion.filter(text => !uncertain.test(text) && !/\b(?:did not|never) (?:see|observe|show|record)\b/.test(text));
  const feedback = evidence.feedback.filter(text => !uncertain.test(text) &&
    !/\b(?:setpoint|desired (?:state|position|speed|angle|travel)|command status|reported target)\b/.test(text));
  const requested = uniquePercentage(evidence.request);
  const actual = motion.length === 1 ? uniquePercentage(motion[0]) : undefined;
  const indicated = feedback.length === 1 ? uniquePercentage(feedback[0]) : undefined;
  if (requested !== undefined && actual !== undefined && actual === indicated && requested !== actual &&
      !/\b(?:pwm|duty cycle|current|voltage|speed|torque|load|flow|pressure)\b/.test(evidence.request) &&
      /\b(?:remains?|stays?|held|rested) at\b/.test(motion[0])) return {
    title: "Observed position agrees with feedback and differs from the command",
    detail: `The command requested ${requested}%. The independent physical indication and reported feedback both show ${actual}%. That agreement does not establish a position-sensor fault. The mechanism did not reach the requested position in the observed test.`,
    nextChecks: ["Have a qualified technician verify the applicable drive, travel limits and load during the same documented test before attributing the discrepancy."],
  };
  const moved = motion.some(text => moving.test(text.replace(stationary, "").replace(negatedMotion, "")) ||
    !/\b(?:not|never|no)\b/.test(text) && pairedReadingChanged(text) === true);
  const stayedStill = motion.some(text => stationary.test(text));
  const heldThroughEvent = feedback.some(text => heldFeedback.test(text) || noFeedbackChange.test(text));
  const signalHeld = heldThroughEvent || feedback.some(text => pairedReadingChanged(text) === false);
  const signalChanged = feedback.some(text => changingFeedback.test(text.replace(noFeedbackChange, "")) || pairedReadingChanged(text) === true);
  const claimsTravel = feedback.some(text => /\b(?:shows?|displays?|reports?) (?:[1-9]\d*(?:\.\d+)?|0\.\d*[1-9]\d*)\s*(?:percent|%)\s+(?:of )?travel\b/.test(text));
  const verifyDrive = "Have a qualified technician verify the delivered actuation at the component during the same command and load before blaming the mechanism.";
  if (stayedStill && !moved && claimsTravel && !signalHeld) return {
    title: "The display does not show that the mechanism moved",
    detail: "The display reports travel, but the independent witness shows the mechanism stayed at its starting point during this command. Check whether the display is showing a requested target or measured position. This mismatch alone does not establish a sensor fault.",
    nextChecks: ["Compare the independent travel observation with actual-position feedback on the same test.", verifyDrive],
  };
  if (positionObjective && !evidence.motion.length && (feedback.length || evidence.missingIndependentObservation)) return {
    title: "Verify actual position or movement independently",
    detail: "The command is a request. Without an independent observation tied to that event, an accepted command or displayed target cannot establish true position or movement. Even confirmed delivery does not measure actual travel.",
    nextChecks: ["Have a qualified technician record independent physical travel or measured angle, and the applicable actual-position feedback against the command during the same documented run."],
  };
  if (moved === stayedStill || signalHeld === signalChanged) return;
  if (stayedStill && signalHeld) return {
    title: "The mechanism and feedback both stayed unchanged",
    detail: "The independent check found that no movement was observed during this event, and the reported feedback showed no change between the reported readings. That does not establish an actuator fault. The requested position may already have been satisfied, or a control, delivered-input, or mechanical condition may have prevented movement.",
    nextChecks: ["Confirm a change from the starting position was requested, then have a qualified technician verify the delivered input and mechanical response using the fitted system's documented checks."],
  };
  if (moved === signalChanged) return;
  const observedState = motion.length === 1 ? namedPosition(motion[0]) : undefined;
  const indicatedState = feedback.length === 1 ? namedPosition(feedback[0]) : undefined;
  const genericReadout = feedback.some(text => /\bscan readout\b/.test(text) && !/\bactual[- ]position|measured[- ]position\b/.test(text));
  return {
    title: moved && !heldThroughEvent
      ? "Reported feedback shows no net change across the observed movement"
      : "Reported feedback and observed movement disagree",
    detail: moved
      ? (heldThroughEvent
        ? (observedState && indicatedState && observedState !== indicatedState
          ? `The physical witness reached ${observedState}, while reported feedback stayed at ${indicatedState}. This supports investigating the feedback path, but does not identify a failed component or justify replacing the actuator.`
          : "Independent observation shows movement during the test while reported feedback stays fixed. This supports investigating the feedback path, but does not identify a failed component.")
        : "Independent readings show movement during the command, while the reported feedback has equal start and end values. Check whether the readings are time-aligned before interpreting this difference. Two equal readings do not show what happened in between.")
      : observedState && indicatedState && observedState !== indicatedState
        ? `The physical witness stayed ${observedState} while the display went to ${indicatedState}. Determine whether the field shows the requested state or actual feedback. The display does not establish that the mechanism moved or that the sensor is faulty.`
        : (genericReadout ? "The readout" : "Reported feedback") +
        " changes during the command while independent observation shows the mechanism stays still. Verify whether the displayed value is a requested target or actual-position feedback. The readout does not verify movement or identify a failed component.",
    nextChecks: [
      "Have a qualified technician confirm that the feedback measures the same moving part and is time-aligned with the independent observation.",
      "Use the fitted system's documented checks to compare the sensor signal with the reported value.",
      ...(!moved ? [verifyDrive] : []),
    ],
  };
}
