// Match the condition of the reported observation, independently of the requested part.
// These profiles explain discriminating tests; they never authorize a repair.
const afterStop = /\b(?:after (?:engine |pump )?(?:shutdown|shut[ -]?off|switch[ -]?off|key[ -]?off)|(?:at|following) key[ -]?off|with (?:the )?(?:engine|pump|ignition) off)\b/i;
const pressureLoss = /\b(?:drops?|decays?|falls?|bleeds? (?:down|off)|loses? pressure|pressure loss)\b/i;

const activeLoss = /\b(?:while|when|with (?:the )?(?:engine|pump)) (?:running|accelerating|energized)|under load|at idle\b/i;
const fuelPressure = /\b(?:fuel|rail) pressure\b/i;

// The latest explicit loss under a named operating state scopes the comparison.
// A normal running observation does not erase a reported shutdown loss.
export function shutdownPressureLoss(text: string) {
  let shutdown = false;
  for (const clause of text.split(/[;!?]|\.(?:\s|$)|\b(?:but|whereas)\b/i)) {
    if (!pressureLoss.test(clause) || /\b(?:never|not|no|doesn't|doesn’t|if|might|would)\b/i.test(clause)) continue;
    if (activeLoss.test(clause)) shutdown = false;
    else if (afterStop.test(clause)) shutdown = true;
  }
  return shutdown;
}

export function localizationEvidence(report: string, question: string) {
  if (!/\b(?:which|identif(?:y|ies)|distinguish(?:es)?|separates?|isolates?|locali[sz]es?|condemn|prove|tell|check next|test next)\b/i.test(question) ||
      /\b(?:calculate|how much|how many|torque|safe to drive|how (?:do|can) I (?:remove|replace))\b/i.test(question)) return;
  if (/\b(?:already isolated|when isolated|after isolating|with .* isolated|confirmed|correction)\b/i.test(report)) return;
  if (report.split(/[;!?]|\.(?:\s|$)/).some(clause => fuelPressure.test(clause) && shutdownPressureLoss(clause)) &&
      shutdownPressureLoss(report) && !/\b(?:oil|brake|boost|tire|tyre|coolant) pressure\b/i.test(report)) {
    const title = "Localize the loss of residual fuel pressure";
    return {
      title,
      detail: "A pressure fall after shutdown alone cannot identify a leaking injector or supply check valve. Have the shop verify the permitted decay over the specified time for the fitted fuel system. If its procedure supports isolating the rail from the supply, compare rail pressure over that same interval. If the isolated rail now holds, investigate supply-side drainback. If the rail still loses pressure excessively, investigate a leak on the rail side, including any return or regulator path in that layout.",
      sources: [{ label: "Manufacturer example · 2010 Journey 3.5L fuel pressure leak-down test", href: "https://charm.li/Dodge%20and%20Ram/2010/Journey%20FWD%20V6-3.5L/Repair%20and%20Diagnosis/Powertrain%20Management/Computers%20and%20Control%20Systems/Testing%20and%20Inspection/Component%20Tests%20and%20General%20Diagnostics/Fuel%20Pressure%20Leak%20Down/" }],
      equivalentAnswers: [title],
    };
  }
  if (/\b(?:tie[ -]rod|track[ -]rod|steering linkage)\b/i.test(report) &&
      /\b(?:play|looseness|lost motion)\b/i.test(report) && /\b(?:rock\w*|revers\w*|side.to.side)\b/i.test(report) &&
      !/\b(?:no (?:free )?play|without (?:free )?play|inner (?:joint )?(?:moves|is loose)|outer (?:joint )?(?:moves|is loose))\b/i.test(report)) {
    const title = "Localize the play across the steering joints";
    return {
      title,
      detail: "Play measured at the wheel or across the linkage does not identify the worn joint. Have the shop reproduce the steering reversal under the specified inspection load and observe both sides of the inner and outer joints separately. Movement of one side before the other localizes lost motion at that interface. Compare it with the permitted movement for that joint and check the mountings before selecting a repair.",
      sources: [{ label: "DVSA steering linkage inspection, section 2.1.3", href: "https://www.gov.uk/guidance/mot-inspection-manual-for-private-passenger-and-light-commercial-vehicles/2-steering" }],
      equivalentAnswers: [title],
    };
  }
}
