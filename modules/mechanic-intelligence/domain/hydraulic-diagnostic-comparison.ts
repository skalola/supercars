import { readInquiryMessage } from "./inquiry-context";
import { projectPhysicalContext } from "./physical-measurement-binding";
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
const flowSource = {
  label: "U.S. DOE Fundamentals Handbook, Fluid Flow, DOE-HDBK-1012/3-92, Rev. 0, Head Loss p. 31",
  href: "https://www.energy.gov/sites/default/files/2026-04/DOE-HDBK-1012-92_VOL3.pdf#page=53",
};
const energySource = {
  label: "U.S. OSHA, Control of hazardous energy, 29 CFR 1910.147(d)(5)–(6)",
  href: "https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147",
};

const hydraulic = /\b(?:hydraulic|fluid[- ]powered|fluid power|oil[- ]powered|caliper|brake (?:hose|circuit|wheel cylinder)|master cylinder|slave cylinder|(?:rod|cap) end|pressure taps? (?:on|at) (?:the )?(?:oil|fluid))\b/i;
const pressure = /\b(?:pressure|psi|kpa|mpa|bar)\b/i;
const response = /\b(?:travel|movement|motion|moves?|moved|stroke|slides?|drag\w*|bind\w*|binding|resistance|released?|retract\w*|extends?|extended|freely|stuck|stationary|still|stall\w*|bound|position|force|loads?|effort|pushing|hard to (?:move|turn)|held back)\b/i;
const comparison = /\b(?:differential pressure|pressure (?:drop|difference|readings?)|pressure (?:across|differed)|(?:both|two) (?:ports|chambers|sides|faces)|upstream|downstream|opposing (?:faces|chambers)|pressure (?:at|in|on)\b|pressure taps?|gauges?|pressure (?:at|under) load|effective areas?)/i;
const release = /\b(?:residual pressure|trapped pressure|retained pressure|pressure (?:remained|stayed|persisted|did not (?:fall|decay|return)|relief|release)|after (?:the )?(?:(?:brake )?pedal|command|lever) (?:was )?released|after (?:pedal|command|pressure) release|after (?:the )?release (?:command|test))\b/i;
const objective = /\b(?:distinguish|differentiat\w*|separate|isolate|proves?|confirm\w*|establish\w*|mean\w*|tell|shows?|verify|indicate\w*|explain\w*|what (?:would|does|did) (?:the|that|this|it)|(?:which|what) (?:additional |further |pressure |two |shop )*(?:evidence|observations?|checks?|readings?|measurements?|tests?|records?|information)|(?:what|where) (?:should|would|could) (?:the )?(?:shop|tech(?:nician)?|mechanic|we) (?:measure|check|compare|observe|look))\b/i;
const procedure = /\b(?:is it safe|(?:safe|okay) to|drive (?:it|home|there)|which part (?:should|do)|bypass|(?:open|loosen|disconnect|crack|unscrew|pierce) (?:the |a )?(?:hose|fitting|bleeder|line|port)|step by step)\b/i;
const numericObjective = /\b(?:calculate|compute|numerical|how (?:many|much))\b/i;
const bracketing = /\b(?:upstream|downstream|pressure taps?|bracket\w*|(?:before|after) (?:the |a )?(?:hydraulic )?(?:hose|valve|line|filter|fitting)|(?:inlet|outlet) (?:gauge|pressure)|restriction|restricted|pressure drop|across (?:the |a )?(?:hose|valve|line|filter|fitting))\b/i;
const specimen = /\b(?:actuator|ram|cylinder|valve|caliper)\s+(?:#\s*)?([a-z]|[1-9]\d?)\b/g;
const mismatched = /\b(?:different|other|another|opposite|separate) (?:component|actuator|cylinder|corner|wheel|test|event|cycle|run|stroke)/i;
const eventLabel = /\b(earlier|later|first|second|third) (?:test|event|cycle|run|stroke)\b/g;
const unknownReading = /\b(?:no (?:independent |local )?(?:pressure )?(?:reading|measurement)|(?:pressure|travel|load) (?:was |is )?not (?:measured|recorded|known)|no (?:actuator[- ]port |local |chamber )pressure was (?:taken|measured|recorded))\b/i;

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
  const latest = workshopReport(parsed.at(-1)!.stem);
  const questionStart = latest.findLastIndex(item => item.role !== "question") + 1;
  const question = latest.slice(questionStart).map(item => item.text).join(" ");
  if (!question || !objective.test(question) || procedure.test(question) ||
      numericObjective.test(question) ||
      physicalActionSafety(turns)?.urgency === "IMMEDIATE") return;
  const preceding = [...parsed.slice(0, -1).flatMap(({ stem }) => workshopReport(stem)), ...latest.slice(0, questionStart)];
  const current = preceding.slice(preceding.findLastIndex(item => item.role === "question") + 1);
  // Missing measurements may be reported explicitly. A plan or hypothetical is never an observation.
  if (current.some(item => item.role !== "observation" && !(
    item.role === "unconfirmed" && unknownReading.test(item.text) &&
    !/\b(?:if|suppose|assuming|might|would|hypothetical|plan)\b/i.test(item.text)
  ))) return;
  const observations = current.filter(item => item.role === "observation");
  if (!observations.length) return;
  const report = observations.map(item => item.text).join(". ");
  const inquiry = report + " " + question;
  if (!hydraulic.test(inquiry) || !pressure.test(inquiry) || !response.test(inquiry) ||
      (!pressure.test(report) && !response.test(report))) return;

  const specimenIds = new Set([...report.matchAll(specimen)].map(match => match[1]));
  const events = new Set([...report.matchAll(eventLabel)].map(match => match[1]));
  const crossScope = locations(inquiry.toLowerCase()).size > 1 || specimenIds.size > 1 ||
    events.size > 1 || mismatched.test(report);

  const blockedOutlet = /\b(?:deadhead\w*|blocked[- ]outlet|outlet (?:was |is )?capped|capped (?:test|bench) (?:block|stand|fixture)|plug (?:blanking|blocking|sealing) (?:its |the )?(?:hydraulic )?outlet|(?:blanked|plugged|sealed) (?:hydraulic )?outlet|(?:supply|outlet)[ -]port (?:was |is )?(?:plugged|blocked|blanked|sealed)|closed (?:direction |control )?valve)\b/i;
  const isolatedSupply = observations.some(({ text }) =>
    blockedOutlet.test(text) && !/\b(?:not|never|would|could|hypothetical|expected|assumed)\b/i.test(text)) &&
    /\b(?:upstream|supply|inlet pressure|pressure (?:recorded |measured |listed )?with (?:an? |the )?(?:(?:supply|outlet) )?port (?:sealed|plugged|blanked|blocked))\b/i.test(report);
  if (isolatedSupply && /\b(?:force|bind\w*|stall\w*|availability|available|pressure)\b/i.test(question)) return {
    title: "Deadheaded upstream pressure does not establish loaded actuator force",
    detail: "The upstream reading describes the blocked circuit state. It does not establish pressure at the actuator during the commanded stroke under load, or distinguish inadequate delivered force from mechanical resistance. An installed observation of no movement does not fill that pressure or load gap.",
    nextChecks: [
      "Use the approved procedure to obtain local actuator-port pressure on the driven and opposing sides, or a valid differential reading, during the same loaded command and actual response.",
      "Bind that pressure to the applicable piston areas and opposing load before drawing a conclusion about mechanical binding.",
    ],
    sources: [forceSource, actuatorSource],
  };

  const states = projectPhysicalContext(observations.map(item => item.text));
  const remotePressure = /\b(?:supply (?:line |manifold )?pressure|upstream (?:reading|pressure|gauge)|pressure at the (?:supply|pump))\b/i.test(report);
  const loadedResponse = (states.some(state => state.loaded) || /\b(?:under load|loaded (?:command|stroke|test)|commanded (?:stroke|lift|motion|extension))\b/i.test(report)) &&
    /\b(?:did not move|no (?:movement|motion|travel)|stall\w*|stayed (?:still|stationary))\b/i.test(report);
  const localPressureMissing = /\b(?:no (?:pressure readings? at (?:the )?(?:cylinder|actuator|chamber|ports?)|(?:local|cylinder[- ]port|actuator[- ]port|chamber) pressure (?:readings?|measurements?))|(?:local|cylinder[- ]port|actuator[- ]port|chamber) pressure (?:was |is )?not (?:measured|recorded))\b/i.test(report);
  if (remotePressure && loadedResponse && localPressureMissing &&
      /\b(?:force|bind\w*|stall\w*|available|resist\w*)\b/i.test(question)) return {
    title: "Supply pressure is not the force-producing chamber reading",
    detail: "The report gives upstream pressure and a loaded motion outcome, but no pressure across the piston during that command. A remote reading and the stalled response cannot distinguish a delivery shortfall from mechanical resistance.",
    nextChecks: [
      "Obtain comparable working- and opposing-port pressures or a direct differential during the same loaded command. Record the matching response, effective area and opposing load.",
    ],
    sources: [forceSource, actuatorSource],
  };

  if (release.test(inquiry)) {
    const checks = [
      "Have a qualified technician use the applicable service procedure to compare local actuator pressure and mechanical resistance on the same component during the same release event.",
      "Verify the design’s released-pressure criterion and isolate stored energy and moving loads before any separate mechanical inspection.",
    ];
    const matchedRelief = !crossScope && observations.find(({ text }) => linked.test(text) && verifiedLow.test(text) &&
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
      detail: (crossScope ? "The reported evidence identifies different components or comparison events. Bind the observations to the same mechanism and release event before drawing a causal inference. " : "") +
        "Compare pressure and resistance at the affected mechanism during the same release event. If resistance eases when verified local pressure falls and the comparison changes only that condition, retained hydraulic force may contribute. If resistance remains at the verified released pressure, investigate mechanical resistance. The present report does not identify a failed part.",
      nextChecks: checks, sources: [actuatorSource, energySource],
    };
  }

  if (!comparison.test(inquiry) && !/\b(?:load|force|resistance|binding|stuck)\b/i.test(inquiry)) return;
  const aboutFlowPath = bracketing.test(inquiry);
  const detail = (crossScope
    ? "The reports do not provide a matched pressure-and-response comparison on one component in one event. "
    : "") +
    "Hydraulic push is pressure times effective area. For opposing chambers, compare the two opposing pressure-area forces. " +
    "The available force must be compared with the resisting load and other mechanical resistance, including friction. Pressure alone cannot establish actual travel. " +
    (aboutFlowPath
      ? "Pressure taps bracketing the same hose, valve, or restriction describe the pressure drop over that section at the measured flow. They do not directly measure the force at the downstream mechanism."
      : "");
  const checks = [
    "Have a qualified technician verify the actuator pressure locations, common pressure reference, effective areas, and resisting load using the applicable service procedure.",
    "Independently observe actual travel or position of the driven mechanism on the same component during the same commanded event and load.",
  ];
  if (aboutFlowPath) checks.unshift(
    "Have the technician compare readings from approved pressure taps immediately upstream and downstream of the same suspect component during one matched flow and load condition.",
  );
  return {
    title: "Verify the mechanical response independently of pressure",
    detail: detail.trim(), nextChecks: checks,
    sources: [forceSource, actuatorSource, ...(aboutFlowPath ? [flowSource] : [])],
  };
}
