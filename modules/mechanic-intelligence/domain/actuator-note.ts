// A text label is advisory. Only a structured capture can establish identity and simultaneity.
export const noteRoles = ["TARGET", "DRIVE", "SENSOR", "MIRROR", "PHYSICAL", "UNKNOWN", "UNOBSERVED", "MIXED"] as const;
type Role = typeof noteRoles[number];

const followUps: Record<Role, string> = {
  TARGET: "What actuator response was observed during that request?",
  DRIVE: "What movement was measured while that drive signal was present?",
  SENSOR: "Which sensor and capture time produced this reading?",
  MIRROR: "What independent observation of the mechanism is available for the same instant?",
  PHYSICAL: "Which actuator, capture time and position did you observe?",
  UNKNOWN: "Where did this value originate: a controller request, a named sensor, or direct observation of the mechanism?",
  UNOBSERVED: "What was actually observed during the test?",
  MIXED: "Can you report each observation separately, with its source?",
};
function classify(text: string): Role {
  // A reported value can have an explicitly unknown origin even when the note
  // also says the technician has not yet identified its source.
  if (/\b(?:source|origin|underlying sensors?)\b.{0,20}\b(?:unknown|unclear|unidentified)\b|\b(?:not|haven['’]t) (?:yet )?identified (?:what feeds|the source)\b/i.test(text)) return "UNKNOWN";
  if (/[?]|\b(?:could|might|would|plan to|will|tomorrow|next run|nobody|never|not|didn’t|didn't|haven't|no measurement)\b/i.test(text)) return "UNOBSERVED";
  const signal = /\b(?:pid|parameter|signal|sensor)\b/i.test(text);
  const duplicated = /\b(?:copied|duplicate|mirrored|repeats?|echoed)\b/i.test(text);
  const sameDisplaySource = /\bsame\b/i.test(text) && /\b(?:both (?:screens|displays|scanners)|second (?:screen|display|scanner))\b/i.test(text);
  const mirror = signal && (duplicated || sameDisplaySource);
  const electronic = /\b(?:scanner|screen|display|tablet|logger|dashboard|scan tool|oscilloscope|scope|waveform|pid|feedback signal)\b/i.test(text);
  const reported = [
    /\b(?:command(?:ed)?|requested|setpoint|target)\b/i.test(text) && "TARGET",
    /\b(?:drive (?:signal|pulse|current)|motor current|pwm duty)\b/i.test(text) && "DRIVE",
    mirror ? "MIRROR" : /\b(?:position sensor|position pid|feedback signal)\b/i.test(text) && "SENSOR",
    !electronic && (/\b(?:directly observed|visually (?:inspected|confirmed)|measured by hand)\b/i.test(text) ||
      /\b(?:watched|observed|saw)\b/i.test(text) && /\b(?:door|arm|flap|shaft|linkage|vane)\b/i.test(text)) && "PHYSICAL",
  ].filter((v): v is "TARGET" | "DRIVE" | "MIRROR" | "SENSOR" | "PHYSICAL" => !!v);
  if (reported.length > 1) return "MIXED";
  return reported[0] ?? "UNKNOWN";
}
export function reviewActuatorNote(note: string) {
  const suggestedRole = classify(note);
  return { note, suggestedRole, followUp: followUps[suggestedRole] };
}
