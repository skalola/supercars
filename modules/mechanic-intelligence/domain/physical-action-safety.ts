import { invalidSupport } from "./support-dependencies";
import { highVoltageHazard } from "./vehicle-urgent-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";

// Evaluate the action and its prerequisites. A shop credential establishes
// account access; it cannot establish how a vehicle is supported in the bay.
const underneath = /\b(?:get|go|crawl|climb|slide|roll|reach|lie|look|inspect|check|work|working|stand)(?:ing)?\s+(?:in\s+)?(?:underneath(?! (?:the )?(?:hood|bonnet|dash|seat|cover))\b|(?:beneath|under) (?:it|(?:the |my |our |a |this |that )?(?:raised |lifted |suspended )?(?:vehicle|truck|van|trailer|car|bus|axle)|the suspended load)\b)|\bfrom (?:beneath|underneath) (?:it|the (?:vehicle|truck|car))\b/i;
const raised = /\b(?:jacks?|jacked|stands?|raised|hoist|lifted|suspended|air suspension|axle stand|underbody|undercarriage|car|truck|vehicle|van|trailer)\b/i;
// With a reported support failure, "crawl under to inspect" can omit the
// vehicle. Require the action to end or introduce a purpose, not a new object.
const impliedEntry = /\b(?:crawl|slide|climb|go|get|lie|reach)\s+(?:under|beneath|underneath)\s*(?=[?.!,;]|$|\bto\s+\w+|\bfor\s+(?:a\s+(?:moment|minute|second)|(?:one|two|a few|\d+)\s+(?:seconds?|minutes?))\b)/i;
const supported = /\b(?:resting|supported|secured|sitting|lowered) on (?:a |the |rated |properly placed |locked |axle |jack |vehicle )*(?:stands|ramps|locked lift)\b/i;
const supportMissing = /\b(?:without|no|before|waiting for|still need|haven't installed)\b[^.!?]{0,35}\bstands?\b|\b(?:only|just|solely)\b[^.!?]{0,28}\bjack\b|\bjack alone\b|\b(?:stand|support|lift lock|one) (?:failed|slipped|collapsed|shifted)\b/i;
const unstableSupport = /\b(?:jack|stand|lift|wheel|vehicle)\s+(?:(?:is|was|has|started|starting|began|to|now|visibly|just)\s+)*(?:tilt(?:ed|ing)?|lean(?:s|ing|ed)?|slip(?:s|ped|ping)?|shift(?:s|ed|ing)?|collaps(?:ed|ing))\b/i;
// Bind the support noun to its changed state within the same assertion,
 // allowing a location between the subject and the change of state.
const changedSupport = /\b(?:jack|stands?|supports?|lift)(?:\s+(?:under|beneath|on|at) (?:the |my |our )?(?:car|truck|vehicle|van|rear|front))?\s+(?:(?:then|has|had|just|suddenly|now)\s+)*(?:moved|gave way|shifted|slipped|collapsed|buckled)\b/i;
const bodyBelow = /\b(?:my|your|his|her|their|a)\s+(?:head|hand|arm|body)\s+(?:underneath|beneath|under)\b/i;
const rotatingPart = /(?<!seat[- ])\b(?:belts?|pulleys?|sprockets?|fans?|(?:fan|impeller) blades?|drive chains?|(?:(?:drive|axle|output|input|propeller|rotating) )?shafts?|spindles?|flywheels?|rollers?)\b/i;
const atRest = /\b(?:stopped|stationary|isolated and still|(?:not|no longer) (?:moving|running|rotating|turning|spinning))\b/i;
const moving = /\b(?:spinning|rotating|moving|running|dragging|pulling|turning|idling)\b/i;
const reachInto = /\b(?:reach(?:ing)? (?:in|into|between|through|past|beyond|toward|near)|(?:pull|grab|retrieve|remove|untangle|free)\b[^.!?]{0,45}\b(?:rag|cloth|sleeve|glove|debris)|(?:hand|fingers?) (?:in|near|between))\b/i;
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
      const hazard = highVoltageHazard(report + ". Can I " + operation[1] + " " + operation[2]);
      if (hazard) return hazard;
    }
  }
  const action = [report, proposedActions].join(". ");
  const loadedSpring = /\b(?:compressed|loaded) (?:strut |coil )?spring|\bspring (?:is |remains |still )*(?:compressed|loaded|under (?:load|tension))\b/i.test(report);
  const slippingRestraint = /\b(?:hook|jaw|compressor|clamp) (?:is |has |started |began |to |just )*(?:slip(?:ped|ping)?|slid(?:ing)?|shift(?:ed|ing)?|broke|failed|gave way)\b/i.test(report);
  if (loadedSpring && slippingRestraint) return {
    urgency:"IMMEDIATE", title:"Keep clear of the loaded spring",
    detail:"Stop work and keep everyone clear of the spring’s release path. Leave the retaining nut and the slipping restraint alone. Have a qualified shop secure the assembly before work resumes.",
    sources:[{label:"Monroe strut guidance on stored spring tension",href:"https://www.monroe.com/technical-resources/installation-guides/quick-strut-installation-instructions.html"}],
  };
  const failedSupport = invalidSupport(observations);
  // An observed loss of support is already a hazard, regardless of which
  // body part or inspection the user mentions next.
  const loadedSupportLoss = failedSupport?.state === "INTEGRITY_LOST" && observations
    .slice(0, failedSupport.event + 1).some(turn => turn.split(/[.!?;]/).some(clause => {
      if (unconfirmedSupport.test(clause)) return false;
      const support = /\b(?:truck|car|van|vehicle|trailer|SUV)\b[^.!?;]*?\b(?:secured|raised|supported|resting|sitting|lowered) on (?:its |a |the |an |rear |front |rated |jack )*(lift|stand|ramp|jack)s?\b/i.exec(clause);
      return support?.[1].toLowerCase() === failedSupport.entity;
    }));
  if (failedSupport?.state === "CONTACT_LOST" || loadedSupportLoss) return {
    urgency: "IMMEDIATE", title: "Stay out from under the vehicle",
    detail: "Do not go underneath or reach under the vehicle. Keep everyone clear and have a qualified recovery service secure it before inspection.",
    sources: [supportSource],
  };
  const unstable = Boolean(failedSupport) || supportMissing.test(report) || unstableSupport.test(report) || changedSupport.test(report);
  // A restarted assembly can be referred to by pronoun in the next assertion.
  // Drop the antecedent on a different subject rather than borrowing its state.
  let previousAssembly = false;
  let motionExposure = false;
  for (const turn of observations) {
    for (const clause of turn.split(/[.!?;]|\b(?:but|then)\b/i)) {
      if (!clause.trim()) continue;
      const assembly: boolean = rotatingPart.test(clause) ||
        (previousAssembly && /^\s*(?:it|it['’]s)\b/i.test(clause));
      previousAssembly = assembly;
      if (assembly && !atRest.test(clause) && moving.test(clause) &&
          !/\b(?:if|might|could start|may start|would|never started)\b/i.test(clause)) motionExposure = true;
    }
  }
  const hot = observations.some(turn => turn.split(/[.!?;]/).some(clause =>
    /\b(?:coolant|radiator|engine)\s+(?:is |has (?:started |begun )?)?(?:boiling|overheating)\b/i.test(clause) &&
    !/\b(?:if|whether|suppose|imagine|not|never)\b/i.test(clause)));
  if (hot && /\b(?:drive|driving|keep going|continue (?:the trip|onward))\b/i.test(action)) return {
    urgency:"IMMEDIATE", title:"Stop safely and shut off the engine",
    detail:"Pull over as soon as it is safe, stop the vehicle and switch off the engine. Do not continue driving while it is overheating. Keep the hot cooling system closed and arrange roadside assistance.",
    sources:[],
  };
  const caughtObject = /\b(?:cloth|rag|sleeve|glove|debris|cable|strap)\b[^.!?;]{0,45}\b(?:tangled|caught|snagged|wrapped|trapped)\b/i.test(report);
  const retrieveObject = caughtObject && /\b(?:pull|grab|free|retrieve|untangle|remove) (?:it|that|this)\b/i.test(action);
  if (motionExposure && (reachInto.test(action) || retrieveObject)) return {
    urgency:"IMMEDIATE", title:"Keep clear of moving machinery",
    detail:"Keep hands, clothing and tools clear. Do not reach in to retrieve anything. Shut down from a safe position, prevent restart and wait for all motion to stop. If anyone is caught, call emergency services.",
    sources:[{label:"HSE safe maintenance guidance",href:"https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm"}],
  };
  const beneathUnstableVehicle = unstable && /\b(?:underneath|beneath)\b(?!\s+(?:(?:the|a)\s+)?(?:hood|bonnet|seat|dash|cover|shelf|bench))/i.test(action)
    && /\b(?:jack|lift|stand)\b/i.test(report) && /\b(?:wheels?|car|van|truck|vehicle)\b/i.test(report);
  const impliedEntryAtSupport = (failedSupport || /\b(?:jack(?: stands?)?|axle stands?|vehicle lift)\b/i.test(report)) && impliedEntry.test(action);
  if ((!impliedEntryAtSupport && !underneath.test(action) && !(bodyBelow.test(action) && (failedSupport || /\b(?:jack|stands?|lift|raised|suspended)\b/i.test(report))) && !beneathUnstableVehicle) || !raised.test(action)) return;
  const confirmedSupport = observations.some(turn => turn.split(/[.;!?]/).some(clause =>
    supported.test(clause) && !unconfirmedSupport.test(clause) &&
    (/\blocked lift\b/i.test(clause) || (/\brated\b/i.test(clause) && /\blevel\b/i.test(clause) && /\b(?:specified|approved|factory) (?:support|lift(?:ing)?) points\b/i.test(clause)))));

  if (!confirmedSupport || unstable) return {
    urgency:"IMMEDIATE", title:"Stay out from under the vehicle",
    detail:"Do not go underneath while a jack alone carries the load or the support is uncertain. Have the vehicle secured on correctly rated stands at the specified support points, or on an appropriate locked lift. If that setup cannot be verified, leave the inspection to a properly equipped shop.",
    sources:[supportSource],
  };
}

export function publishSafeGuidance(observations: readonly string[], guidance: ConsumerGuidance): ConsumerGuidance {
  const actions = [guidance.title, guidance.detail, ...(guidance.nextChecks ?? []),
    ...(guidance.repairPaths ?? []), guidance.question].filter(Boolean).join(". ");
  return physicalActionSafety(observations, actions) ?? guidance;
}
