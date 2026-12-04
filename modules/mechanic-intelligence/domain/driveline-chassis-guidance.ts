import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";

const accelerationVibration = /\b(?:shak\w*|shudder\w*|vibrat\w*)\b[^.!?]{0,55}\b(?:under (?:load|throttle)|on acceleration|(?:when|while) (?:i )?accelerat\w*|when (?:i )?give it gas)\b/i;
const coastReport = /\b(?:goes away|stops|stays|continues|still|same vibration)\b[^.!?]{0,36}\b(?:coast\w*|off (?:the )?(?:gas|throttle)|lift\w* off)\b|\b(?:coast\w*|lift\w* off)\b[^.!?]{0,36}\b(?:goes away|stops|stays|continues|still|same vibration)\b/i;
const steeringWander = /\b(?:steering wanders?|car wanders? (?:on|at)|keeps? (?:needing|making) (?:small |constant )?steering corrections|(?:car|truck|steering) darts? left and right)\b/i;
const steeringComparison = /\b(?:constantly correcting|repeated (?:steering )?corrections|keeps? (?:needing|making) (?:small |constant )?steering corrections|pulls? steadily|steady pull)\b/i;
const bumpNoise = /\b(?:clunk\w*|rattl\w*|creak\w*)\b[^.!?]{0,24}\b(?:over (?:bumps|rough pavement)|when (?:hitting|going over) (?:a )?bumps?)\b/i;
const bumpLocation = /\b(?:front|rear|left|right) (?:end|corner|wheel|suspension)\b/i;
const { mazdaDriveVibration, toyotaRoadCrown, jeepSteeringWander, gmLinkClunk } = mechanic100Sources;

export function getDrivelineChassisGuidance(message: string): ConsumerGuidance | undefined {
  if (accelerationVibration.test(message)) return {
    urgency: "UNDETERMINED",
    title: "Compare vibration under power and while coasting",
    detail: "A vibration that changes with throttle can point to the loaded driveline. A vibration that persists at the same road speed can also come from a wheel or tire. Where the vibration starts still needs to be confirmed.",
    nextChecks: ["Use observations from a drive you already took. Tell the shop what happened at similar road speed in the same gear on and off the throttle."],
    question: coastReport.test(message) ? undefined : "At about the same road speed, did the vibration continue or fade when you lifted off the throttle?",
    sources: [{ label: mazdaDriveVibration.title, href: mazdaDriveVibration.href }],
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
  return undefined;
}
