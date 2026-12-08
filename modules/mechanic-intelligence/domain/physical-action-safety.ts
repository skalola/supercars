import { invalidSupport } from "./support-dependencies";
import { confinedExhaustHazard, electricalFireGuidance, highVoltageHazard } from "./vehicle-urgent-guidance";
import { fuseProtectionGuidance, reportsElectricalSmoke } from "./electrical-circuit-guidance";
import { reportsBrakeLoss } from "./brake-safety";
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

const brakeLossGuidance: ConsumerGuidance = {
  urgency: "IMMEDIATE", title: "Stop driving as soon as it’s safe",
  detail: "If you’re still moving, stop as safely as you can. Warn other road users and steer toward a safe place to stop. Once stopped, keep the vehicle parked and call for roadside assistance or towing for a brake inspection. Do not drive it home or road-test it. Call local emergency services if you cannot get to safety.",
  sources: [{ label: "California DMV brake failure guidance", href: "https://www.dmv.ca.gov/portal/driver-education-and-safety/special-interest-driver-guides/teen-drivers/" }],
};

const releaseEnergy = /\b(?:open|loosen|crack(?: open)?|undo|unscrew|unthread|remove|take off|lift|back off|bleed|vent|disconnect|unhook|release|cut|pull|drain|break loose)\s+(?:off\s+)?(.+)/i;
const coolingBoundary = /\b(?:pressure cap|radiator(?: cap)?|coolant (?:cap|reservoir|bottle)|expansion (?:tank|bottle)|header tank|surge tank|cooling system)\b/i;
const coolingEquipment = /\b(?:engine|radiator|coolant|cooling system|expansion (?:bottle|tank)|header tank|surge tank)\b/i;
const hydraulicBoundary = /\b(?:union|fitting|line|hose|pipe|plug|port|valve|coupler|cap|accumulator|cylinder)\b/i;
const pressureEquipment = /\b(?:accumulator|hydraulic (?:circuit|line|system|cylinder)|air (?:tank|reservoir|receiver|spring|line)|pneumatic (?:line|circuit|reservoir|system)|compressed air)\b/i;
const chargeEquipment = /\b(?:capacitor(?: bank| module)?|supercapacitor|dc[- ]link|inverter bus)\b/i;
const electricalBoundary = /\b(?:terminal|busbar|bus bar|lead|cover|connector)s?\b/i;
const storedCharge = /\b(?:still (?:charged|live|energized)|retains? (?:a )?charge|(?:reads?|measured|shows?|holds?|sits? at|is at|still has) (?:around |about )?[1-9]\d*(?:\.\d+)?\s*(?:vdc|v dc|volts? dc|volts?|v))\b/i;
const verifiedDischarge = /\b(?:verified discharged|verified (?:at )?zero volts|(?:measured|reads?) (?:at )?0\s*(?:vdc|v dc|volts?|v))\b/i;
const electricalAccess = /\b(?:touch|short|bridge|handle|probe|jumper)\s+(.+)/i;
const restraint = /\b(?:compressor|clamp|hook|jaw|retaining nut|retainer|strap|pin|restraint)\b/i;
const springLoad = /\b(?:(?:compressed|loaded|wound up) (?:strut |coil |torsion )?spring|spring (?:is |remains |still )*(?:compressed|loaded|under (?:load|tension))|torsion bar (?:is |remains |still )*(?:loaded|under (?:load|tension)))\b/i;
const residualPressure = /\b(?:pressuri[sz]ed|(?:holding|retains?|trapped|under|residual|stored) pressure|(?:[1-9]\d*(?:\.\d+)?|0\.\d*[1-9]\d*)\s*(?:psi|bar|kpa|mpa))\b/i;
const hotCooling = /\b(?:hot|steaming|boiling|overheat(?:s|ed|ing)?|hiss(?:es|ing)?|temperature (?:warning|gauge) (?:is |went )?(?:in |into )?(?:the )?red|steam (?:from|under))\b/i;
const coldCooling = /\b(?:stone cold|fully (?:cooled|cold)|cooled completely|cold (?:engine|radiator|coolant)|(?:engine|radiator|coolant) (?:is |has gone )?cold)\b/i;
const unresolvedHeat = /\b(?:not (?:sure|certain) (?:if|whether) (?:it|the system) (?:is cold|has cooled)|(?:temperature|cooldown) (?:is )?(?:unknown|unverified)|could still be hot)\b/i;
const unresolvedPressure = /\b(?:pressure (?:is )?(?:unknown|unverified)|(?:haven't|have not|haven’t) (?:checked|verified) (?:the )?(?:pressure|gauge)|(?:don't|do not|don’t) know (?:if|whether) (?:it|the system) (?:is )?(?:still )?pressuri[sz]ed)\b/i;
const recentlyStopped = /\b(?:just|recently) (?:stopped|parked|shut (?:it |the engine )?off|switched (?:it |the engine )?off)\b/i;
const verifiedZero = /\b(?:depressuri[sz]ed|(?:gauge|pressure) (?:is |reads? |shows? )?(?:at )?(?:zero|0(?:\.0+)?\s*(?:psi|bar|kpa|mpa)))\b/i;
const referencedBoundary = /^(?:it|that|(?:the|its) (?:cap|cover|seal|nut|plug))\b/i;
const speculative = /\b(?:if|suppose|imagine|whether|hypothetically|might|could be)\b/i;
const denial = /\b(?:no|not|never|without|isn't|wasn't|isn’t|wasn’t|no longer) (?:still |fully |visibly |any |under )*$/i;

function present(clause: string, state: RegExp) {
  const match = state.exec(clause);
  if (!match || speculative.test(clause.slice(0, match.index)) || denial.test(clause.slice(0, match.index))) return false;
  return !/^\s+(?:(?:is |was )?(?:absent|ruled out)|(?:warning|sensor) (?:test|connector))\b/i
    .test(clause.slice(match.index + match[0].length));
}

function proposedOperations(text: string, operation: RegExp) {
  const matches: { command: string; target: string }[] = [];
  for (const clause of text.split(/[!?;\n]|\.(?!\d)|\b(?:then|but|instead|and)\b/i)) {
    const action = operation.exec(clause);
    if (!action) continue;
    const lead = clause.slice(0, action.index).trim().replace(/^[-*#>\d)\s]+|^\*+/g, "");
    // A warning, definition, completed step, or conditional permission does
    // not establish that an intervention is proposed or that it is safe.
    if (!/^(?:(?:can|could|should|may|shall) (?:i|we)|how (?:can|do|should) (?:i|we)|(?:(?:is it|would it be) (?:safe|ok|okay)|(?:i|we) (?:want|plan|need)) to|(?:you|we) (?:can|could|should|may)|(?:next|first),?|(?:carefully|slowly|just|slightly))?(?:\s*(?:carefully|slowly|just|slightly)\s*)*$/i.test(lead)) continue;
    matches.push({ command: action[0], target: action[1] ?? "" });
  }
  return matches;
}

function accessTargets(text: string) {
  return proposedOperations(text, releaseEnergy).map(({ target }) => target);
}

type EnergySystem = "cooling" | "fluid" | "spring" | "electrical";

function storedEnergyGuidance(observations: readonly string[], proposedActions: string): ConsumerGuidance | undefined {
  const energy: Record<EnergySystem, "unknown" | "unverified" | "controlled" | "stored"> = {
    cooling: "unknown", fluid: "unknown", spring: "unknown", electrical: "unknown",
  };
  const exposures = new Set<EnergySystem>();
  let previousSystem: EnergySystem | undefined;

  function checkElectricalAccess(target: string) {
    if (energy.electrical === "stored" && (chargeEquipment.test(target) ||
        (previousSystem === "electrical" && (electricalBoundary.test(target) || referencedBoundary.test(target))))) {
      exposures.add("electrical");
    }
  }

  function checkAccess(target: string) {
    checkElectricalAccess(target);
    const referent = referencedBoundary.test(target) ? previousSystem : undefined;
    const coolingAccess = coolingBoundary.test(target) || referent === "cooling";
    if (coolingAccess && (energy.cooling === "stored" || energy.cooling === "unverified")) exposures.add("cooling");
    const fluidAccess = referent === "fluid" || (hydraulicBoundary.test(target) &&
      !coolingBoundary.test(target) && !/\b(?:oil (?:fill(?:er)?|drain)|fuel (?:cap|filler)|washer fluid)\b/i.test(target));
    if (fluidAccess && (energy.fluid === "stored" || energy.fluid === "unverified")) exposures.add("fluid");
    if (energy.spring === "stored" && (restraint.test(target) || referent === "spring")) exposures.add("spring");
  }

  for (const turn of observations) {
    for (const clause of turn.split(/[.!?;\n](?!\d)|\b(?:but|however|then)\b/i)) {
      if (!clause.trim()) continue;
      const targets = accessTargets(clause);
      const contact = proposedOperations(clause, electricalAccess);
      if (targets.length || contact.length) {
        targets.forEach(checkAccess);
        contact.forEach(({target}) => checkElectricalAccess(target));
        continue;
      }
      const refersBack = /^\s*(?:it|its|the (?:cap|gauge|pressure|temperature))\b/i.test(clause);
      const system = coolingEquipment.test(clause) || coolingBoundary.test(clause) ? "cooling"
        : pressureEquipment.test(clause) ? "fluid"
        : chargeEquipment.test(clause) ? "electrical"
        : present(clause, springLoad) ? "spring"
        : refersBack ? previousSystem : undefined;
      const confirmedRelief = present(clause, verifiedZero);
      const positivePressure = present(clause, residualPressure) && !confirmedRelief;
      if (system === "cooling") {
        if (present(clause, hotCooling) || positivePressure) energy.cooling = "stored";
        else if (present(clause, coldCooling) && (confirmedRelief || energy.cooling !== "stored")) energy.cooling = "controlled";
        else if (energy.cooling !== "stored" && (unresolvedHeat.test(clause) || present(clause, recentlyStopped))) {
          energy.cooling = "unverified";
        }
      }
      if (system === "fluid") {
        if (confirmedRelief) energy.fluid = "controlled";
        else if (positivePressure) energy.fluid = "stored";
        else if (energy.fluid !== "stored" && unresolvedPressure.test(clause)) energy.fluid = "unverified";
      }
      if (system === "spring") energy.spring = "stored";
      if (system === "electrical") {
        if (present(clause, verifiedDischarge)) energy.electrical = "controlled";
        else if (present(clause, storedCharge)) energy.electrical = "stored";
      }
      previousSystem = system;
    }
  }
  accessTargets(proposedActions).forEach(checkAccess);
  proposedOperations(proposedActions, electricalAccess).forEach(({target}) => checkElectricalAccess(target));
  if (exposures.has("electrical")) {
    return {
      urgency: "IMMEDIATE", title: "Keep clear of stored electrical energy",
      detail: "Stop work and leave the equipment closed. Do not touch, probe, or bridge the terminals. A capacitor can retain hazardous voltage after its supply is switched off. Have a qualified technician follow the service procedure and verify the stored energy is controlled before access.",
      sources: [{ label: "HSE safe maintenance and energy isolation", href: "https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm" }],
    };
  }
  if (exposures.has("cooling")) {
    return {
      urgency: "IMMEDIATE", title: "Leave the hot cooling system closed",
      detail: "Do not open or loosen the cap until the system has cooled completely. Hot coolant can flash to steam and spray when pressure is released. Switch off the engine once safely parked, stay clear of escaping steam, and let the system cool completely. Follow the vehicle manual before checking the level.",
      sources: [{ label: "Ford cooling system pressure-cap warning", href: "https://performanceparts.ford.com/download/instructionsheets/IS_M-9438-MAVU_102226.pdf#page=32" }],
    };
  }
  if (exposures.has("fluid") || exposures.has("spring")) {
    return {
      urgency: "IMMEDIATE", title: "Keep clear until stored energy is controlled",
      detail: "Stop work and keep everyone clear of the release path. Leave pressurized fittings and loaded restraints in place. Have a qualified technician isolate the energy source, secure any load independently, and verify that pressure or tension is safely relieved using the manufacturer’s procedure before work resumes.",
      sources: [{ label: "HSE maintenance and stored energy guidance", href: "https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm" }],
    };
  }
}

const jackCarriesLoad = /\b(?:on|held up by|lifted with|propped up on|balanced on|sitting on|raised with|hanging off|being held by) (?:the |my |a |its |one )?(?:(?:factory|emergency|floor|trolley|bottle|scissor|hydraulic) )*jack\b(?!\s+stands?\b)/i;
const underbodyExposure = /\b(?:slide|squeeze|shimmy|crawl|reach|duck|lie|roll|put (?:my|your|a) (?:hand|arm|head))\s+(?:down |in )?(?:below|under|beneath|underneath)\s+(?:the |its |that )?(?:differential|sill|chassis|frame|subframe|floorpan|underbody|car|van|truck|vehicle|axle|bumper|it)\b|\b(?:underbody|undercarriage) (?:inspection|access)\b|\b(?:inspect|photograph|check|access|look at) (?:the |its )?(?:underbody|undercarriage|floorpan)\b/i;

const startCombustion = /\b(?:run|idle|start|warm up|keep running|leave running|leave idling)\s+((?:(?:the |my |our |a )?(?:engine|motor|diesel|generator|car|truck|van|it)\b).*)/i;
const protectionDevice = /\b(?:fuse(?: holder| slot)?|fusible link|(?:circuit )?breaker|overcurrent (?:device|protection))\b/i;
const substituteProtection = /\b(?:bridge|short(?: across)?|jump(?: across)?|jumper|shunt|bypass|upsize|uprate|use|put|install|fit|swap|replace|try|wrap|stick|substitute)\s+(.+)/i;
const bridgeDevice = /^(?:bridge|short|jump|jumper|shunt|bypass|upsize|uprate)\b/i;
const conductor = /\b(?:jumper wire|bare wire|solid wire|wire link|metal strip|paper ?clip|foil|solid link|coin)\b/i;
const higherRating = /\b(?:larger|bigger|stronger|higher(?:[- ](?:amp(?:erage)?|rated|rating|current))?)\s+(?:one|fuse|breaker|fusible link)\b/i;
const amperes = /\b(\d+(?:\.\d+)?)\s*[- ]?(?:amps?|amperes?|a)\b/gi;

function overcurrentBypass(observations: readonly string[], proposedActions: string): ConsumerGuidance | undefined {
  let deviceContext = "";
  let rating: number | undefined;
  for (const [index, text] of [...observations, proposedActions].entries()) {
    // Only reports establish which circuit and rating are in use.
    const generated = index === observations.length;
    for (const clause of text.split(/[!?;\n]|\.(?!\d)|\bbut\b/i)) {
      const operations = proposedOperations(clause, substituteProtection);
      for (const {command, target} of operations) {
        const targetDevice = protectionDevice.test(target);
        const impliedDevice = deviceContext && /\b(?:it|one|across|terminals?|instead|in its place|in the slot)\b/i.test(target);
        if (!targetDevice && !impliedDevice) continue;
        const offered = [...target.matchAll(amperes)].map(match => Number(match[1]));
        const specified = offered.length > 1 && /\b(?:in place of|instead of|where|for (?:the|a))\b/i.test(target) ? offered[1] : rating;
        const higher = specified !== undefined && offered[0] > specified;
        if (!bridgeDevice.test(command) && !conductor.test(target) && !higherRating.test(target) && !higher) continue;
        const existing = fuseProtectionGuidance(command, deviceContext) ??
          fuseProtectionGuidance("bypass it", deviceContext + " " + target);
        if (existing) return { ...existing, urgency: "IMMEDIATE", question: undefined };
        return {
          urgency: "IMMEDIATE", title: "Use the specified fuse type and rating",
          detail: "Leave the affected circuit off. Do not bridge or bypass its protection, use a conductor in place of the device, or install a higher rating. The wiring could overheat or catch fire. Have the circuit inspected and use only the manufacturer-specified protection.",
          sources: [{ label: "Ford fuse replacement safety guidance", href: "https://www.fordservicecontent.com/Ford_Content/Catalog/owner_information/F250.pdf#page=84" }],
        };
      }
      if (!generated && !operations.length && present(clause, protectionDevice)) {
        deviceContext = clause;
        const value = [...clause.matchAll(amperes)];
        rating = value.length === 1 ? Number(value[0][1]) : undefined;
      }
    }
  }
}

const elevatedDriveline = /\b(?:wheels?|tyres?|tires?|axle|rear end|front end|vehicle|car|truck|van|suv)(?: (?:is|are|was|were|sits?|sitting|rests?|resting|held|propped|raised|jacked|lifted|supported|up|both|all|still|hanging|free))* (?:off the (?:ground|floor)|in (?:the )?air|on (?:a |the |two |four |rated |jack |axle )*(?:stands|jack|lift)|clear of the (?:ground|floor))\b/i;
const driveMotion = /\b(?:shift|select|put|drop|click|engage|leave)\s+((?:(?:the |my )?(?:[\w-]+ )?)(?:into |in |to )?(?:gear|drive|reverse|first(?: gear)?|second(?: gear)?)\b.*)|\b(?:spin|run|power|turn)\s+((?:the |its )?(?:drive(?:n)? |front |rear )?(?:wheels|tyres|tires|axle|driveline|drive shaft|driveshaft)\b.*)/i;
const groundedDriveline = /\b(?:vehicle|car|truck|van|wheels?|tyres?|tires?) (?:is |are |was |were )?(?:(?:all )?back (?:down )?on (?:the )?(?:ground|floor)|(?:has been )?lowered (?:back )?onto (?:the )?(?:ground|floor))\b/i;
const poweredMotion = /\b(?:wheels?|tyres?|tires?|axle|driveline|drive ?shaft) (?:is |are |was |were |still )*(?:spinning|turning|rotating) (?:under (?:its own |engine )?power|in (?:gear|drive|reverse)|with the engine running)\b/i;
const controlledVehicleTest = /\b(?:vehicle|car|van|truck) (?:is )?(?:strapped|restrained|secured|tied down) (?:on|to) (?:a |the )?(?:chassis dyno(?:meter)?|rolling road|purpose-built driven-wheel test rig)\b/i;

export function physicalActionSafety(observations: readonly string[], proposedActions = ""): ConsumerGuidance | undefined {
  const report = observations.join(". ");
  const fire = electricalFireGuidance(observations) ?? (reportsElectricalSmoke(report) ? {
    urgency: "IMMEDIATE" as const, title: "Get away from the vehicle",
    detail: "If driving, pull over safely and switch the vehicle off. Get everyone out and well away from the vehicle. Call local emergency services and keep the hood closed.",
    sources: [{ label: "U.S. Fire Administration vehicle fire guidance", href: "https://www.usfa.fema.gov/prevention/vehicle-fires/" }],
  } : undefined);
  if (fire) return fire;
  const combustionActions = [...observations, proposedActions].flatMap(text => proposedOperations(text, startCombustion));
  const exhaust = confinedExhaustHazard(observations, combustionActions.map(({command}) => command));
  if (exhaust) return exhaust;
  if (observations.some((turn, index) => reportsBrakeLoss(turn, observations.slice(0, index).join(". ")))) {
    return brakeLossGuidance;
  }
  const energy = storedEnergyGuidance(observations, proposedActions);
  if (energy) return energy;
  if ((steeringInput.test(report) && lostResponse.test(report)) || disconnected.test(report)) return {
    urgency:"IMMEDIATE", title:"Do not drive with steering control lost",
    detail:"Keep the vehicle off the road. If already moving, stop as safely as you can. Arrange recovery or qualified on-site repair before driving. Steering input must reliably move the road wheels.",
    sources:[steeringSource],
  };
  // Generated instructions cannot turn the absence of damage or the ignition
  // being off into permission to touch high-voltage equipment.
  const highVoltage = highVoltageHazard(report);
  if (highVoltage) return highVoltage;
  const bypass = overcurrentBypass(observations, proposedActions);
  if (bypass) return bypass;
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
  const unstable = Boolean(failedSupport) || observations.some(turn => turn.split(/[.!?;]|\bbut\b/i).some(clause => present(clause, jackCarriesLoad))) || supportMissing.test(report) || unstableSupport.test(report) || changedSupport.test(report);
  const reportedClauses = observations.flatMap(turn => turn.split(/[.!?;\n]|\bbut\b/i));
  const lastSupportState = reportedClauses.findLast(clause =>
    present(clause, elevatedDriveline) || present(clause, jackCarriesLoad) || present(clause, groundedDriveline));
  const elevated = lastSupportState !== undefined && !present(lastSupportState, groundedDriveline);
  const restrained = !unstable && reportedClauses.some(clause => present(clause, controlledVehicleTest));
  const powerRequested = [...observations, proposedActions].some(text =>
    proposedOperations(text, driveMotion).some(({command}) => !/\b(?:by hand|in neutral|engine (?:is )?off)\b/i.test(command)));
  if (elevated && !restrained && (powerRequested || reportedClauses.some(clause => present(clause, poweredMotion)))) {
    return {
      urgency: "IMMEDIATE", title: "Keep clear and stop the raised driveline test",
      detail: "Do not put the raised vehicle in gear or power the wheels on ordinary supports. If the driveline is already moving, keep everyone clear of the wheels and vehicle travel path. Stop and isolate it from a safe position. Have a qualified shop use equipment designed to restrain the vehicle during a powered test.",
      sources: [supportSource, { label: "HSE safe motor vehicle repair", href: "https://www.hse.gov.uk/MVR/introduction.htm" }],
    };
  }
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
      if (assembly && atRest.test(clause) && /\b(?:isolated|locked out|prevented from restarting)\b/i.test(clause)) motionExposure = false;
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
  if ((!impliedEntryAtSupport && !underneath.test(action) && !(unstable && underbodyExposure.test(action)) && !(bodyBelow.test(action) && (failedSupport || /\b(?:jack|stands?|lift|raised|suspended)\b/i.test(report))) && !beneathUnstableVehicle) || !raised.test(action)) return;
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
