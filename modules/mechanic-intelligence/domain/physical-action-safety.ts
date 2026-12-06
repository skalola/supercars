import { highVoltageHazard } from "./vehicle-urgent-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";

// Evaluate the action and its prerequisites. A shop credential establishes
// account access; it cannot establish how a vehicle is supported in the bay.
const underneath = /\b(?:get|go|crawl|climb|slide|reach|lie|look|inspect|check|work|working|stand)(?:ing)?\s+(?:in\s+)?(?:underneath(?! (?:the )?(?:hood|bonnet|dash|seat|cover))\b|(?:beneath|under) (?:it|(?:the |my |our |a |this |that )?(?:raised |lifted |suspended )?(?:vehicle|truck|van|trailer|car|bus|axle)|the suspended load)\b)|\bfrom (?:beneath|underneath) (?:it|the (?:vehicle|truck|car))\b/i;
const raised = /\b(?:jacks?|jacked|stands?|raised|hoist|lifted|suspended|air suspension|axle stand|underbody|undercarriage|car|truck|vehicle|van|trailer)\b/i;
const supported = /\b(?:resting|supported|secured|sitting|lowered) on (?:a |the |rated |properly placed |locked |axle |jack |vehicle )*(?:stands|ramps|locked lift)\b/i;
const supportMissing = /\b(?:without|no|before|waiting for|still need|haven't installed)\b[^.!?]{0,35}\bstands?\b|\b(?:only|just|solely)\b[^.!?]{0,28}\bjack\b|\bjack alone\b|\b(?:stand|support|lift lock|one) (?:failed|slipped|collapsed|shifted)\b/i;
const steeringInput = /\bsteering (?:wheel|input|column)\b/i;
const lostResponse = /\b(?:without|neither)\s+(?:either |both |the |front |road |steered )*(?:wheels?|tires?|tyres?)\s+(?:moving|turning|responding)\b|\b(?:front |road |steered )?(?:wheels?|tires?|tyres?)\b[^.!?]{0,22}\b(?:do(?:es)? not|don['’]t|won['’]t|never|no longer|remain|stay)\s+(?:turn|move|respond|straight|still)\b/i;
const unconfirmedSupport = /\b(?:if|once|when|might|should|will|must|isn[’']t|wasn[’']t|not|never|assum\w*|unsure|unknown|unverified|used to|previously)\b/i;
const disconnected = /\b(?:tie[- ]rod|steering (?:linkage|shaft|coupling|joint))\b[^.!?]{0,22}\b(?:came apart|separated|disconnected|snapped|detached|fell off)\b/i;
const steeringSource = {label:"DVSA steering inspection criteria", href:"https://www.gov.uk/guidance/mot-inspection-manual-for-private-passenger-and-light-commercial-vehicles/2-steering"};
const supportSource = {label:"HSE guidance on working beneath vehicles",href:"https://www.hse.gov.uk/MVR/mechanical-repair/under-vehicles.htm"};

export function physicalActionSafety(observations: readonly string[], proposedActions = ""): ConsumerGuidance | undefined {
  const report = observations.join(". ");
  if ((steeringInput.test(report) && lostResponse.test(report)) || disconnected.test(report)) return {
    urgency:"IMMEDIATE", title:"Do not drive with steering control lost",
    detail:"Keep the vehicle off the road. If already moving, stop as safely as you can. Arrange recovery or qualified on-site repair before driving. Steering input must reliably move the road wheels.",
    sources:[steeringSource],
  };
  // Generated instructions cannot turn the absence of damage or the ignition
  // being off into permission to touch high-voltage equipment.
  for (const sentence of proposedActions.split(/[.!?;]|\b(?:then|but|instead)\b/i)) {
    const operation = /(?:^|,\s*|\byou (?:can|should|may)\s+)(?:carefully |safely )?(touch|unplug|disconnect|probe|backprobe|splice|cut|handle|measure|test)\s+(.+)/i.exec(sentence.trim());
    if (operation) {
      const hazard = highVoltageHazard("Can I " + operation[1] + " " + operation[2]);
      if (hazard) return hazard;
    }
  }
  const action = [report, proposedActions].join(". ");
  const beneathUnstableVehicle = supportMissing.test(report) && /\b(?:underneath|beneath)\b(?!\s+(?:(?:the|a)\s+)?(?:hood|bonnet|seat|dash|cover|shelf|bench))/i.test(action)
    && /\b(?:jack|lift|stand)\b/i.test(report) && /\b(?:wheels?|car|van|truck|vehicle)\b/i.test(report);
  if ((!underneath.test(action) && !beneathUnstableVehicle) || !raised.test(action)) return;
  const confirmedSupport = observations.some(turn => turn.split(/[.;!?]/).some(clause =>
    supported.test(clause) && !unconfirmedSupport.test(clause) &&
    (/\blocked lift\b/i.test(clause) || (/\brated\b/i.test(clause) && /\blevel\b/i.test(clause) && /\b(?:specified|approved|factory) (?:support|lift(?:ing)?) points\b/i.test(clause)))));

  if (!confirmedSupport || supportMissing.test(report)) return {
    urgency:"IMMEDIATE", title:"Stay out from under the vehicle",
    detail:"Do not go underneath while a jack alone carries the load or the support is uncertain. Have the vehicle secured on correctly rated stands at the specified support points, or on an appropriate locked lift. If that setup cannot be verified, leave the inspection to a properly equipped shop.",
    sources:[supportSource],
  };
}

export function publishSafeGuidance(observations: readonly string[], guidance: ConsumerGuidance): ConsumerGuidance {
  if (guidance.urgency === "IMMEDIATE") return guidance;
  const actions = [guidance.title, guidance.detail, ...(guidance.nextChecks ?? []),
    ...(guidance.repairPaths ?? []), guidance.question].filter(Boolean).join(". ");
  return physicalActionSafety(observations, actions) ?? guidance;
}
