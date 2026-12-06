import type { ConsumerGuidance } from "./consumer-guidance";

// Evaluate the action and its prerequisites. A shop credential establishes
// account access; it cannot establish how a vehicle is supported in the bay.
const underneath = /\b(?:get|go|crawl|climb|slide|reach|lie|look|inspect|check|work|working|stand)(?:ing)?\s+(?:in\s+)?(?:underneath|beneath|under)\b|\bfrom (?:beneath|underneath)\b/i;
const raised = /\b(?:jacks?|jacked|stands?|raised|hoist|lifted|suspended|air suspension|axle stand|underbody|undercarriage|car|truck|vehicle|van|trailer)\b/i;
const supported = /\b(?:resting|supported|secured|sitting|lowered) on (?:a |the |rated |properly placed |locked |axle |jack |vehicle )*(?:stands|ramps|locked lift)\b/i;
const supportMissing = /\b(?:without|no|before|waiting for|still need|haven't installed)\b[^.!?]{0,35}\bstands?\b|\b(?:only|just|solely)\b[^.!?]{0,28}\bjack\b|\bjack alone\b|\b(?:stand|support|lift lock|one) (?:failed|slipped|collapsed|shifted)\b/i;
const steeringInput = /\bsteering (?:wheel|input|column)\b/i;
const lostResponse = /\b(?:without|neither)\s+(?:either |both |the |front |road |steered )*(?:wheels?|tires?|tyres?)\s+(?:moving|turning|responding)\b|\b(?:front |road |steered )?(?:wheels?|tires?|tyres?)\b[^.!?]{0,22}\b(?:do(?:es)? not|don['’]t|won['’]t|never|no longer|remain|stay)\s+(?:turn|move|respond|straight|still)\b/i;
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
  const action = [report, proposedActions].join(". ");
  if (underneath.test(action) && raised.test(action) && (!supported.test(report) || supportMissing.test(report))) return {
    urgency:"IMMEDIATE", title:"Stay out from under the vehicle",
    detail:"Do not go underneath while a jack alone carries the load or the support is uncertain. Have the vehicle secured on correctly rated stands at the specified support points, or on an appropriate locked lift. If that setup cannot be verified, leave the inspection to a properly equipped shop.",
    sources:[supportSource],
  };
}
