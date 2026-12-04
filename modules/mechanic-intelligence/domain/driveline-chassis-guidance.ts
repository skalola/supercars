import { getDrivelineMotionGuidance } from "./driveline-motion-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { getVibrationCheckProgress } from "./driveline-check-progression";

const accelerationVibration = /\b(?:shak\w*|shudder\w*|vibrat\w*)\b[^.!?]{0,55}\b(?:under (?:load|throttle)|on acceleration|(?:when|while) (?:i )?accelerat\w*|when (?:i )?give it gas)\b/i;
const steeringWander = /\b(?:steering wanders?|car wanders? (?:on|at)|keeps? (?:needing|making) (?:small |constant )?steering corrections|(?:car|truck|steering) darts? left and right)\b/i;
const steeringComparison = /\b(?:constantly correcting|repeated (?:steering )?corrections|keeps? (?:needing|making) (?:small |constant )?steering corrections|pulls? steadily|steady pull)\b/i;
const bumpNoise = /\b(?:clunk\w*|rattl\w*|creak\w*)\b[^.!?]{0,24}\b(?:over (?:bumps|rough pavement)|when (?:hitting|going over) (?:a )?bumps?)\b/i;
const bumpLocation = /\b(?:front|rear|left|right) (?:end|corner|wheel|suspension)\b/i;
const roadSpeedNoise = /\b(?:hum\w*|growl\w*|roar\w*|rumbl\w*)\b[^.!?]{0,48}\b(?:with (?:road |vehicle )?speed|faster (?:i|we) (?:drive|go)|as (?:i|we) speed up|\d+\s*(?:mph|km\/h)|when (?:i )?turn\w*|in (?:a |the )?turn)\b/i;
const changingWithTurn = /\b(?:when (?:i )?turn\w*|in (?:a |the )?turn|during turns?|while coast\w*|when (?:i )?coast\w*)\b/i;
const multiAxleDrive = /\b(?:awd|4wd|4x4|4h|4l|four[- ]wheel drive|all[- ]wheel drive)\b/i;
const turning = /\b(?:turn\w*|cornering)\b/i;
const binding = /\b(?:bind\w*|hop\w*|buck\w*|shudder\w*)\b/i;
const reportedDriveMode = /\b(?:2h|4h|4l|4a|awd auto|awd lock|locked mode)\b/i;
const surface = /\b(?:dry pavement|dry road|dry asphalt|dry concrete|gravel|snow|mud|loose surface|wet pavement)\b/i;
const manualDriveline = /\b(?:manual (?:transmission|transaxle|gearbox)|stick[- ]shift|[456][ -]speed manual|my manual(?=\s+(?:whin\w*|growl\w*|hum\w*|howl\w*)))\b/i;
const drivelineNoise = /\b(?:whin(?:e[sd]?|ing)|howl\w*|growl\w*|hum\w*)\b/i;
const coast = /\b(?:coast\w*|(?:let|letting|lift|lifting) off (?:the )?(?:gas|throttle)|off (?:the )?(?:gas|throttle))\b/i;
const sameSpeedGearComparison = /\b(?:same|similar|matched) (?:road )?speed\b[^.!?]{0,44}\b(?:another|different|both|either|two) gears?\b|\b(?:another|different|both|either|two) gears?\b[^.!?]{0,44}\b(?:same|similar|matched) (?:road )?speed\b/i;
const { mazdaDriveVibration, gmWheelVibration, toyotaRoadCrown, jeepSteeringWander, gmLinkClunk, audiWheelNoise,
  fordPartTime4wd, stellantisTireCircumference, toyotaGearWhine, gmFinalDriveNoise, mazdaWheelNoiseMimic } = mechanic100Sources;

export function getDrivelineChassisGuidance(message: string): ConsumerGuidance | undefined {
  if (multiAxleDrive.test(message) && turning.test(message) && binding.test(message)) return {
    urgency: "UNDETERMINED",
    title: "Check drive mode and tire match before blaming the transfer case",
    detail: "A locked part-time 4WD mode can bind in turns on dry pavement. In a mode intended for the surface, tire mismatch or a coupling fault can cause a similar symptom.",
    nextChecks: ["Save the displayed drive mode, road surface and any recent tire changes. Check the owner’s manual for the modes intended for that surface. If binding persists in a permitted mode, ask a shop to check tire rolling circumference and coupling operation."],
    question: reportedDriveMode.test(message) && surface.test(message) ? undefined : "What drive mode was displayed, and what surface were you turning on?",
    sources: [fordPartTime4wd, stellantisTireCircumference].map(({ title: label, href }) => ({ label, href })),
  };
  if (manualDriveline.test(message) && drivelineNoise.test(message) && coast.test(message)) {
    const compared = sameSpeedGearComparison.test(message);
    return {
      urgency: "UNDETERMINED",
      title: "Compare the coast noise at the same road speed",
      detail: compared
        ? "Your same-speed gear comparison gives the shop a way to separate a gear-related sound from one that follows vehicle speed. The gearbox and final drive can share a housing, so the shop still needs to localize the sound."
        : "A noise when you lift off the throttle can come from the gearbox, final drive, a wheel bearing, or a tire. Where it starts needs to be checked before choosing parts.",
      nextChecks: ["Share what you already noticed about gear, road speed, and throttle. Ask the shop to localize the same noise across the gearbox, final drive, wheel bearings and tires."],
      question: compared ? undefined : "From a drive you already took, did the sound change in a different gear at about the same road speed?",
      sources: [toyotaGearWhine, gmFinalDriveNoise, mazdaWheelNoiseMimic].map(({ title: label, href }) => ({ label, href })),
    };
  }
  const motion = getDrivelineMotionGuidance(message);
  if (motion) return motion;
  if (accelerationVibration.test(message)) return {
    urgency: "UNDETERMINED",
    title: "Compare vibration under power and while coasting",
    detail: "A vibration that changes with throttle can point to the loaded driveline. A vibration that persists at the same road speed can also come from a wheel or tire. Where the vibration starts still needs to be confirmed.",
    nextChecks: ["Use observations from a drive you already took. Tell the shop what happened at similar road speed in the same gear on and off the throttle."],
    question: "At about the same road speed, did the vibration continue or fade when you lifted off the throttle?",
    ...getVibrationCheckProgress(message),
    pendingCheck: "DRIVELINE_VIBRATION",
    sources: [mazdaDriveVibration, gmWheelVibration].map(({ title: label, href }) => ({ label, href })),
  };
  if (steeringWander.test(message)) return {
    urgency: "UNDETERMINED",
    title: "Distinguish steering wander from a steady pull",
    detail: "Repeated steering corrections and a steady drift to one side are different observations. Road slope and tires can influence drift. Steering play and alignment need their own checks.",
    nextChecks: ["Report whether it takes repeated corrections on a straight road. Ask for a tire and steering-play inspection before treating the alignment as the cause."],
    question: steeringComparison.test(message) ? undefined : "Does it drift steadily to one side or need repeated corrections in both directions?",
    sources: [{ label: toyotaRoadCrown.title, href: toyotaRoadCrown.href }, { label: jeepSteeringWander.title, href: jeepSteeringWander.href }],
  };
  if (bumpNoise.test(message)) return {
    urgency: "UNDETERMINED",
    title: "Locate the bump-related suspension noise",
    detail: "A link attachment and a spring or strut mounting area can make similar noises over bumps. The sound needs to be matched to the physical source.",
    nextChecks: ["Tell the shop which corner and road condition brought on the noise. Ask it to inspect the link attachments and spring or strut mounts before choosing a part."],
    question: bumpLocation.test(message) ? undefined : "Where does it sound like the noise comes from?",
    sources: [{ label: gmLinkClunk.title, href: gmLinkClunk.href }],
  };
  if (roadSpeedNoise.test(message)) return {
    urgency: "UNDETERMINED",
    title: "Separate wheel-bearing noise from tire noise",
    detail: "A hum or growl that follows road speed can come from a wheel bearing or a tire. Changes in a turn are a clue, and sound can travel across the vehicle.",
    nextChecks: ["Share when the noise changed on a drive you already took. Ask the shop to inspect tire wear and localize the noise across the wheel ends before choosing a bearing or tire."],
    question: changingWithTurn.test(message) ? undefined : "From what you already observed, did the noise change during turns or while coasting at a similar speed?",
    sources: [{ label: audiWheelNoise.title, href: audiWheelNoise.href }],
  };
  return undefined;
}
