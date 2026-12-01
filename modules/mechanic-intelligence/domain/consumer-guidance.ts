export const CONSUMER_GUIDANCE_LIMIT = 500;
const recallSource = { label: "NHTSA recall lookup", href: "https://www.nhtsa.gov/recalls" };
const fireSource = { label: "U.S. Fire Administration vehicle fire safety", href: "https://www.usfa.fema.gov/prevention/vehicle-fires/" };

export type ConsumerGuidance = {
  urgency: "IMMEDIATE" | "UNDETERMINED";
  title: string;
  detail: string;
  question?: string;
  sources: readonly { label: string; href: string }[];
};

const topics: { match: RegExp; question: string }[] = [
  { match: /\b(?:won['’]t start|doesn['’]t start|crank\w*|click\w* when (?:i )?start)\b/i,
    question: "When you last tried to start it, did the engine turn over, click, or stay silent?" },
  { match: /\b(?:warning|check engine|dashboard|code [pbcu]\d{4})\b/i,
    question: "What was the exact warning message or code, and when did it first appear?" },
  { match: /\b(?:rattle|noise|knock|squeal|vibration|shake)\w*\b/i,
    question: "When do you notice it most, such as at startup, while braking, or at a particular speed?" },
  { match: /\b(?:leak|fluid|puddle)\w*\b/i,
    question: "From a safe distance, where did you first notice the fluid, and were there any warning lights?" },
];

export function getConsumerGuidance(symptom: string, followUp?: string): ConsumerGuidance {
  const message = [symptom, followUp].filter(Boolean).join(". ");
  if (/\b(?:on fire|caught fire|flames|smoke (?:pouring |coming )?(?:from|out of) (?:under )?(?:the )?(?:hood|bonnet|dashboard|battery|engine bay))\b/i.test(message)) {
    return {
      urgency: "IMMEDIATE", title: "Get away from the vehicle",
      detail: "If you’re driving, pull over as soon as it’s safe. Turn off the vehicle, get everyone out, move away from traffic, and call local emergency services.",
      sources: [fireSource],
    };
  }
  if (/\b(?:brakes? (?:failed|stopped working|won['’]t work|don['’]t work)|brake pedal (?:went |goes |sank )?(?:all the way )?to the floor|(?:lost|no|loss of) (?:braking|steering)|can['’]t steer|steering (?:failed|stopped working))\b/i.test(message)) {
    return {
      urgency: "IMMEDIATE", title: "Stop driving as soon as it’s safe",
      detail: "Get to a safe location and arrange roadside assistance or towing. Call local emergency services if anyone is in immediate danger.",
      sources: [],
    };
  }

  if (!followUp) return {
    urgency: "UNDETERMINED", title: "Gather one more detail",
    detail: "There’s too little information to identify a cause or determine whether the vehicle is safe to drive.",
    question: topics.find(({ match }) => match.test(symptom))?.question ?? "When does it happen, and what changed just before you noticed it?",
    sources: [recallSource],
  };

  return {
    urgency: "UNDETERMINED", title: "Share these observations with a mechanic",
    detail: "A confirmed cause requires a vehicle-specific inspection. Share what happened, when it occurs, and any warning messages. Wait for a confirmed finding before selecting a replacement part.",
    sources: [recallSource],
  };
}
