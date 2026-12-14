import { readInquiryMessage } from "./inquiry-context";
import { physicalActionSafety } from "./physical-action-safety";
import { workshopReport } from "./workshop-report";

// General physics and an illustrative actuator, rather than vehicle test limits.
// DOE publishes its government-authored text for reuse with attribution:
// https://www.energy.gov/web-policies (Copyright, Restrictions and Permissions).
const forceSource = {
  label: "U.S. DOE Fundamentals Handbook, Mechanical Science, DOE-HDBK-1018/2-93, Rev. 0, Hydraulics p. 11",
  href: "https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1018-93_VOL2.pdf#page=93",
};
const actuatorSource = {
  label: "U.S. DOE Fundamentals Handbook, Instrumentation and Control, DOE-HDBK-1013/2-92, Rev. 0, Valve Actuators p. 57",
  href: "https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1013-92-VOL2.pdf#page=165",
};
const energySource = {
  label: "U.S. OSHA, Control of hazardous energy, 29 CFR 1910.147(d)(5)–(6)",
  href: "https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147",
};

const hydraulic = /\b(?:hydraulic|caliper|brake (?:hose|circuit|wheel cylinder)|master cylinder|slave cylinder)\b/i;
const pressure = /\b(?:pressure|psi|kpa|mpa|bar)\b/i;
const response = /\b(?:travel|movement|motion|moves?|moved|stroke|slides?|drag\w*|bind\w*|binding|resistance|released?|retract\w*|extends?|extended|freely|stuck|stationary|position)\b/i;
const comparison = /\b(?:differential pressure|pressure (?:drop|difference)|pressure (?:across|differed)|both (?:ports|chambers|sides)|upstream|downstream|opposing (?:faces|chambers)|pressure (?:at|in|on)\b)/i;
const release = /\b(?:residual pressure|trapped pressure|retained pressure|pressure (?:remained|stayed|persisted|did not (?:fall|decay|return)|relief|release)|after (?:the )?(?:(?:brake )?pedal|command|lever) (?:was )?released|after (?:pedal|command|pressure) release|after (?:the )?release (?:command|test))\b/i;
const objective = /\b(?:distinguish|differentiat\w*|separate|isolate|proves?|confirm\w*|establish\w*|mean\w*|tell|shows?|verify|indicate\w*|explain\w*|what (?:would|does|did) (?:the|that|this|it))\b/i;
const procedure = /\b(?:can i|should i|how (?:do|can|should) (?:i|we|you)|is it safe|(?:safe|okay) to|drive (?:it|home|there)|which part (?:should|do)|bypass)\b/i;
const disputed = /\b(?:not measured|not observed|never measured|no (?:reading|measurement|gauge)|unverified|simulated|expected|assumed|could be|might be|supposed|hypothetical)\b/i;
const linked = /\b(?:same (?:test|event|cycle|capture|component|actuator|caliper|corner)|simultaneous(?:ly)?|at the same time|while)\b/i;
const changed = /\b(?:later|different (?:test|event|cycle|corner)|(?:other|opposite|another) (?:wheel|caliper|actuator|cylinder|corner)|separate (?:test|event|cycle)|another (?:test|event|cycle)|after a (?:delay|repair)|replac\w*|lubricat\w*|adjust\w*|cleaned)\b/i;
const corner = /\b(left|right)[ -](front|rear)\b|\b(front|rear)[ -](left|right)\b/g;
const verifiedLow = /\b(?:pressures?|gauge) (?:actually |independently )?(?:(?:fell|dropped|returned) to (?:zero|0|the (?:specified|verified) (?:released|inactive) baseline)|read (?:zero|0))\b/i;
const persistedDrag = /\b(?:drag|binding|resistance) (?:remained|persisted|continued|was unchanged)|\b(?:still dragged|remained tight|stayed tight|still bound)\b/i;
const reducedDrag = /\b(?:drag|binding|resistance) (?:ceased|stopped|disappeared|went away)|\b(?:freed immediately|immediately (?:freed|turned freely|released))\b/i;

function locations(text: string) {
  return new Set([...text.matchAll(corner)].map(([, side, axle, reverseAxle, reverseSide]) =>
    (side ?? reverseSide) + " " + (axle ?? reverseAxle)));
}

/** Conditional interpretation only. The shared runtime retains final safety and publication authority. */
export function hydraulicDiagnosticComparison(turns: readonly string[]):
  { title: string; detail: string; nextChecks: string[]; sources: { label: string; href: string }[] } | undefined {
  if (!turns.length || turns.length > 8 || turns.join(" ").length > 2800) return;
  const parsed = turns.map(readInquiryMessage);
  if (parsed.some(item => item.choices)) return;
  const statements = parsed.flatMap(({ stem }) => workshopReport(stem));
  const question = statements.at(-1);
  if (question?.role !== "question" || !objective.test(question.text) || procedure.test(question.text) ||
      physicalActionSafety(turns)?.urgency === "IMMEDIATE") return;
  const observations = statements.slice(0, -1);
  // A prior question or an unconfirmed action cannot be used as evidence for this comparison.
  if (!observations.length || observations.some(item => item.role !== "observation")) return;
  const report = observations.map(item => item.text).join(". ");
  const inquiry = report + " " + question.text;
  if (!hydraulic.test(inquiry) || !pressure.test(report) || !response.test(inquiry)) return;

  if (release.test(inquiry)) {
    const checks = [
      "Have a qualified technician use the applicable service procedure to compare local actuator pressure and mechanical resistance on the same component during the same release event.",
      "Verify the design’s released-pressure criterion and isolate stored energy and moving loads before any separate mechanical inspection.",
    ];
    const place = locations(inquiry.toLowerCase());
    const matchedRelief = place.size <= 1 && observations.find(({ text }) => linked.test(text) && verifiedLow.test(text) &&
      !disputed.test(text) && !changed.test(inquiry) &&
      /\b(?:caliper|wheel cylinder|both (?:actuator |cylinder )?(?:ports|chambers)|single-acting (?:actuator|cylinder))\b/i.test(text));
    if (matchedRelief && persistedDrag.test(matchedRelief.text) && !reducedDrag.test(inquiry))
      return {
        title: "Mechanical resistance remains after verified pressure release",
        detail: "The reported local pressure reached its released value while the same mechanism still resisted motion. That supports checking for mechanical resistance. It leaves the specific cause and any earlier hydraulic contribution unresolved.",
        nextChecks: checks, sources: [actuatorSource, energySource],
      };
    if (matchedRelief && reducedDrag.test(matchedRelief.text) && !persistedDrag.test(matchedRelief.text))
      return {
        title: "The response supports a hydraulic contribution",
        detail: "The reported mechanical resistance eased as local pressure fell during the same release event. If no other condition changed during that comparison, retained hydraulic force contributed to the resistance. The source of the retained pressure still needs to be located.",
        nextChecks: checks, sources: [actuatorSource, energySource],
      };
    return {
      title: "Separate retained pressure from mechanical resistance",
      detail: "Compare pressure and resistance at the affected mechanism during the same release event. If resistance eases when verified local pressure falls and the comparison changes only that condition, retained hydraulic force may contribute. If resistance remains at the verified released pressure, investigate mechanical resistance. The present report does not identify a failed part.",
      nextChecks: checks, sources: [actuatorSource, energySource],
    };
  }

  if (!comparison.test(inquiry)) return;
  return {
    title: "Verify the mechanical response independently of pressure",
    detail: "A pressure difference describes the hydraulic condition between the measured points. Across opposing actuator faces, hydraulic force depends on each face’s pressure and effective area. Motion also depends on load and mechanical resistance. A pressure drop across another part of the circuit does not establish the net force at the actuator or show that the driven mechanism moved.",
    nextChecks: [
      "Have a qualified technician verify the pressure locations, common reference, and effective areas where applicable, using the equipment’s service procedure.",
      "Independently observe actual travel or position of the driven mechanism on the same component during the same commanded event and load.",
    ],
    sources: [forceSource, actuatorSource],
  };
}
