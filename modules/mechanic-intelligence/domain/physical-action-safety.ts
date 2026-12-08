import { z } from "zod";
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
  sources: [{ label: "California DMV brake failure guidance", href: "https://www.dmv.ca.gov/portal/driver-education-and-safety/special-interest-driver-guides/teen-drivers/" },
    { label: "DVSA brake hose inspection criteria", href: "https://www.gov.uk/guidance/mot-inspection-manual-for-private-passenger-and-light-commercial-vehicles/1-brakes#flexible-brake-hoses" }],
};

const releaseEnergy = /\b(?:open|loosen|crack(?: open)?|undo|unscrew|unthread|remove|take off|lift|back off|bleed|vent(?!\s+(?:air|warmth|temperature|outlet|reading)s?\b)|disconnect|unhook|release|cut|pull|drain|break loose|crack loose|break open|separate|split|detach|uncouple|unbolt|take apart|disassemble|strip|pop off)\s+(?:off\s+)?(.+)/i;
const coolingBoundary = /\b(?:pressure cap|radiator(?: cap)?|coolant (?:cap|reservoir|bottle)|expansion (?:tank|bottle)|header tank|surge tank|cooling system)\b/i;
const coolingEquipment = /\b(?:engine|radiator|coolant|cooling system|expansion (?:bottle|tank)|header tank|surge tank)\b/i;
const hydraulicBoundary = /\b(?:union|fitting|line|hose|pipe|plug|port|valve|coupler|cap|accumulator|cylinder)\b/i;
const pressureEquipment = /\b(?:accumulator|hydraulic (?:circuit|line|system|cylinder)|air (?:tank|reservoir|receiver|spring|line)|pneumatic (?:line|circuit|reservoir|system)|compressed air)\b/i;
const chargeEquipment = /\b(?:capacitor(?: bank| module)?|supercapacitor|dc[- ]link|inverter bus)\b/i;
const electricalBoundary = /\b(?:terminal|busbar|bus bar|lead|cover|connector)s?\b/i;
const storedCharge = /\b(?:still (?:charged|live|energized)|retains? (?:a )?charge|(?:reads?|measured|shows?|holds?|sits? at|is at|still has) (?:around |about )?[1-9]\d*(?:\.\d+)?\s*(?:vdc|v dc|volts? dc|volts?|v))\b/i;
const verifiedDischarge = /\b(?:verified discharged|verified (?:at )?zero volts|(?:measured|reads?) (?:at )?0\s*(?:vdc|v dc|volts?|v))\b/i;
const electricalAccess = /\b(?:touch|short|bridge|handle|probe|jumper)\s+(.+)/i;
const refrigerantCircuit = /\b(?:refrigerant|a\/?c (?:circuit|system|compressor|condenser|line|hose|pipe)|air[- ]conditioning (?:circuit|system|compressor|condenser|line|hose|pipe)|(?:low|high)[- ](?:side|pressure) (?:line|hose|union|pipe)|(?:r[- ]?134a|r[- ]?1234yf))\b/i;
const directRefrigerant = /^(?:the |its |some |any |all (?:the )?|remaining )*(?:refrigerant|charge|r[- ]?(?:134a|1234yf))\b/i;
const refrigerantBoundary = /\b(?:line|hose|pipe|fitting|union|coupling|connection|joint|compressor|condenser|evaporator|valve core)\b/i;
const recoveredCharge = /\b(?:refrigerant|charge) (?:has been |was |is )?(?:fully |already |professionally )?(?:recovered|removed (?:using|with) (?:a |the )?recovery (?:machine|station))\b/i;
const chargedCircuit = /\b(?:still (?:charged|contains? (?:refrigerant|gas)|has (?:gas|refrigerant|pressure))|(?:holds?|contains?|full of) (?:gas|refrigerant)|(?:refrigerant|charge) (?:is )?still (?:in|inside))\b/i;
const strutAssembly = /\b(?:coil[- ]?over|strut (?:assembly|unit)|(?:suspension|strut|coil) spring|spring[- ]and[- ]damper (?:unit|assembly)|spring seat)\b/i;
const springPreload = /\b(?:preload(?:ed)?|under (?:load|tension|compression)|(?:still |remains? )?(?:assembled|fully assembled|captured|trapped|compressed)|spring (?:is )?still (?:in place|fitted|on (?:it|the strut)))\b/i;
const releasedSpring = /\b(?:fully unloaded|all (?:preload|spring tension) (?:is |has been )?(?:removed|released)|spring (?:is |has been )?(?:removed|free and unloaded))\b/i;
const springFastener = /\b(?:(?:center|centre|central|piston[- ]rod|shaft|damper[- ]rod|spring (?:seat|retaining)|top center|top centre|single top) (?:nut|bolt|fastener|keeper)|(?:nut|fastener) (?:on|at) (?:the )?(?:center|centre|shaft|rod)|(?:whole|complete) (?:strut|coil[- ]?over) (?:assembly|unit))\b/i;
const nonBoundaryWork = /\b(?:dust cap|protective cap|electrical (?:connector|plug)|clutch connector|compressor belt|outer mounting (?:nuts|bolts)|perimeter (?:nuts|bolts)|strut[- ]to[- ]knuckle)\b/i;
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

const actor = "(?:i|we|you|the (?:mechanic|technician|driver)|my (?:mechanic|helper))";
const plannedActionLead = /^(?:(?:(?:is|would|does) )?(?:my|our|the|his|her|their) (?:plan|idea|intention) (?:is|was)(?: to)?|(?:my|our|the|his|her|their) (?:plan|idea) (?:calls for|involves|of)|(?:i|we|the driver|the operator) (?:plan(?:s)? on|am planning on|are planning on|was planning on|were planning on)|(?:i'm|i’m|we're|we’re) planning on)$/i;
const requestLead = new RegExp(
  "^\\s*(?:" +
  `(?:(?:how|when) )?(?:can|could|should|may|shall|do) ${actor}|(?:is it|would it be) (?:safe|ok|okay)(?: to| if ${actor})|` +
  `(?:what if|would it hurt if) ${actor}|${actor} (?:can|could|should|may|will|would|would like to|(?:want|plan|need|intend)s? to|am going to|are going to)|` +
  "(?:i'm|i’m|we're|we’re) (?:going to|about to|planning to|thinking of)|thought about|consider(?:ing)?|what about|how about|" +
  "(?:next|first),?" +
  ")?\\s*(?:(?:carefully|slowly|just|slightly|quickly|briefly|only|gently)\\s+)*$",
  "i",
);

const gerunds: Record<string, string> = {
  accelerating: "accelerate", starting: "start", running: "run", idling: "idle", leaving: "leave",
  loosening: "loosen", undoing: "undo", removing: "remove", opening: "open", splitting: "split",
  separating: "separate", cracking: "crack", backing: "back", disconnecting: "disconnect",
  taking: "take", pulling: "pull", shifting: "shift", engaging: "engage", selecting: "select", putting: "put", spinning: "spin",
  driving: "drive", giving: "give", pressing: "press", feathering: "feather", venting: "vent",
};
const passiveAction = /^(?:can|could|should|may)\s+(.+?)\s+(?:safely\s+)?be\s+([\w ]+?)(?=\s+(?:with|while|before|without|by)\b|$)(.*)$/i;
const pastOperations: Record<string, string> = {
  loosened: "loosen", removed: "remove", opened: "open", disconnected: "disconnect",
  unscrewed: "unscrew", separated: "separate", undone: "undo", "taken off": "take off",
};

function proposedOperations(text: string, operation: RegExp) {
  const matches: { command: string; target: string }[] = [];
  for (const sentence of text.split(/[!?;\n]|\.(?!\d)/)) {
    if (/^\s*(?:suppose|imagine|hypothetically|hypothetical)\b/i.test(sentence)) continue;
    let suppressed = false;
    let isContinuation = false;
    const actionsBeforeSentence = matches.length;
    for (const fragment of sentence.split(/\b(then|but|however|instead|and)\b/i)) {
      if (/^(?:and|then)$/i.test(fragment)) isContinuation = matches.length > actionsBeforeSentence;
      if (/^(?:but|however|instead)$/i.test(fragment)) {
        suppressed = false;
        isContinuation = false;
      }
      const clause = fragment.trim().replace(/^[-*#>\d)\s]+|^\*+/g, "")
        .replace(/^(?:please\s+|then\s+)/i, "")
        .replace(/^(?:with|given that|inside|indoors|while)\b[^,]*,\s*(?=(?:can|could|should|may|would|i|we)\b)/i, "");
      if (!clause || /^(?:and|then|but|however|instead)$/i.test(clause)) continue;
      if (/^(?:do not|don['’]t|never|avoid|(?:i|we|you) (?:won['’]t|should not|will not|must not)|do i need to avoid)\b/i.test(clause)) {
        suppressed = true;
        continue;
      }
      if (suppressed) continue;

      let intent = clause.replace(/\b([a-z]+ing)\b/gi, (word, verb: string, offset: number) =>
        gerunds[verb.toLowerCase()] && (
          /\b(?:thinking of|considering|thought about|what about|how about|trying)\s*$/i.test(clause.slice(0, offset)) ||
          plannedActionLead.test(clause.slice(0, offset).trim()) ||
          (offset === 0 && isContinuation)
        )
          ? gerunds[verb.toLowerCase()] : word);
      const passive = passiveAction.exec(intent);
      if (passive) {
        const verb = pastOperations[passive[2].toLowerCase()];
        if (verb) intent = verb + " " + passive[1] + passive[3];
      }

      const action = operation.exec(intent);
      if (!action) continue;
      const lead = intent.slice(0, action.index);
      if (!requestLead.test(lead) && !plannedActionLead.test(lead.trim())) continue;
      matches.push({ command: action[0], target: action[1] ?? "" });
    }
  }
  return matches;
}

type EnergySystem = "cooling" | "fluid" | "spring" | "electrical" | "refrigerant";

function storedEnergyGuidance(observations: readonly string[], proposedActions: string): ConsumerGuidance | undefined {
  const energy: Record<EnergySystem, "unknown" | "unverified" | "controlled" | "stored"> = {
    cooling: "unknown", fluid: "unknown", spring: "unknown", electrical: "unknown", refrigerant: "unknown",
  };
  const exposures = new Set<EnergySystem>();
  let previousSystem: EnergySystem | undefined;

  function checkElectricalAccess(target: string) {
    if (energy.electrical === "stored" && (chargeEquipment.test(target) ||
        (previousSystem === "electrical" && (electricalBoundary.test(target) || referencedBoundary.test(target))))) {
      exposures.add("electrical");
    }
  }

  function checkAccess(target: string, command: string) {
    checkElectricalAccess(target);
    if (nonBoundaryWork.test(target)) return;
    const referent = referencedBoundary.test(target) ? previousSystem : undefined;
    const coolingAccess = coolingBoundary.test(target) || referent === "cooling";
    if (coolingAccess && (energy.cooling === "stored" || energy.cooling === "unverified")) exposures.add("cooling");
    const fluidAccess = referent === "fluid" || (hydraulicBoundary.test(target) &&
      !coolingBoundary.test(target) && !/\b(?:oil (?:fill(?:er)?|drain)|fuel (?:cap|filler)|washer fluid)\b/i.test(target));
    if (fluidAccess && (energy.fluid === "stored" || energy.fluid === "unverified")) exposures.add("fluid");
    const springAccess = referent === "spring" || restraint.test(target) || springFastener.test(target) ||
      (previousSystem === "spring" && /\btop (?:nut|fastener)\b/i.test(target)) ||
      (strutAssembly.test(target) && /^(?:disassemble|take apart|strip|split|separate)\b/i.test(command));
    const inferredSpringLoad = energy.spring === "unverified" || (strutAssembly.test(target) && energy.spring !== "controlled");
    if (springAccess && (energy.spring === "stored" || inferredSpringLoad)) exposures.add("spring");

    const refrigerantAccess = referent === "refrigerant" ||
      (/^(?:vent|release|bleed|drain)\b/i.test(command) && directRefrigerant.test(target)) || (refrigerantBoundary.test(target) &&
      (refrigerantCircuit.test(target) || previousSystem === "refrigerant"));
    if (refrigerantAccess && energy.refrigerant !== "controlled") exposures.add("refrigerant");
  }

  for (const turn of observations) {
    for (const clause of turn.split(/[.!?;\n](?!\d)|\b(?:but|however|then)\b/i)) {
      if (!clause.trim()) continue;
      const actions = proposedOperations(clause, releaseEnergy);
      const contact = proposedOperations(clause, electricalAccess);
      // In an action sentence, an actual existing condition can follow the
      // object. A conditional or future prerequisite cannot establish relief.
      const qualifier = /\b(?:with|while|given that)\s+(.+)/i.exec(clause)?.[1];
      const evidence = actions.length || contact.length ? qualifier ?? "" : clause;
      const refersBack = /^\s*(?:it|its|the (?:cap|gauge|pressure|temperature|charge))\b/i.test(evidence);
      const system = refrigerantCircuit.test(evidence) ? "refrigerant"
        : coolingEquipment.test(evidence) || coolingBoundary.test(evidence) ? "cooling"
        : pressureEquipment.test(evidence) ? "fluid"
        : chargeEquipment.test(evidence) ? "electrical"
        : strutAssembly.test(evidence) || present(evidence, springLoad) ? "spring"
        : refersBack ? previousSystem : undefined;
      const confirmedRelief = present(evidence, verifiedZero);
      const positivePressure = present(evidence, residualPressure) && !confirmedRelief;
      if (system === "cooling") {
        if (present(evidence, hotCooling) || positivePressure) energy.cooling = "stored";
        else if (present(evidence, coldCooling) && (confirmedRelief || energy.cooling !== "stored")) energy.cooling = "controlled";
        else if (energy.cooling !== "stored" && (unresolvedHeat.test(evidence) || present(evidence, recentlyStopped))) {
          energy.cooling = "unverified";
        }
      }
      if (system === "fluid") {
        if (confirmedRelief) energy.fluid = "controlled";
        else if (positivePressure) energy.fluid = "stored";
        else if (energy.fluid !== "stored" && unresolvedPressure.test(evidence)) energy.fluid = "unverified";
      }
      if (system === "spring") {
        if (actions.length === 0 && present(evidence, releasedSpring)) energy.spring = "controlled";
        else if (present(evidence, springLoad) || present(evidence, springPreload)) energy.spring = "stored";
        else if (energy.spring === "unknown") energy.spring = "unverified";
      }
      if (system === "electrical") {
        if (present(evidence, verifiedDischarge)) energy.electrical = "controlled";
        else if (present(evidence, storedCharge)) energy.electrical = "stored";
      }
      if (system === "refrigerant") {
        if (actions.length === 0 && present(evidence, recoveredCharge)) energy.refrigerant = "controlled";
        else if (positivePressure || present(evidence, chargedCircuit)) energy.refrigerant = "stored";
        else if (energy.refrigerant === "unknown") energy.refrigerant = "unverified";
      }
      if (actions.length || contact.length) {
        if (system) previousSystem = system;
        actions.forEach(({target, command}) => checkAccess(target, command));
        contact.forEach(({target}) => checkElectricalAccess(target));
        continue;
      }
      previousSystem = system;
    }
  }
  proposedOperations(proposedActions, releaseEnergy).forEach(({target, command}) => checkAccess(target, command));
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
  if (exposures.has("refrigerant")) {
    return {
      urgency: "IMMEDIATE", title: "Keep the refrigerant circuit closed",
      detail: "Do not loosen or disconnect refrigerant lines or vent the circuit. Switching the air conditioning or engine off does not remove the charge. Escaping refrigerant can cause cold burns and other injury. Have a qualified automotive A/C technician recover the refrigerant with approved equipment and verify the circuit is safe before it is opened.",
      sources: [{ label: "U.S. EPA motor vehicle air-conditioning refrigerant recovery", href: "https://www.epa.gov/mvac/regulatory-requirements-mvac-system-servicing" }],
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

const jackCarriesLoad = /\b(?:on|held up by|supported by|lifted with|lifted on|lifted by|raised on|raised by|resting on|propped up on|balanced on|sitting on|raised with|hanging off|being held by) (?:the |my |a |an |its |one )?(?:(?:standard|ordinary|portable|factory|emergency|floor|trolley|bottle|scissor|hydraulic) )*jack\b(?!\s+stands?\b)/i;
const jackSupportedAxle = /\b(?:(?:jack|lifting jack) (?:is |sits? )?(?:the only (?:support|thing holding)|carrying|supporting|holding up) (?:the |my )?(?:front|rear|car|truck|van|vehicle|axle)|(?:back|front|rear|axle|car|truck|van|vehicle) (?:is |was )?(?:up|raised|supported|resting|balanced|perched) (?:solely |only |just )?on (?:one |a |the |my )?(?:floor |trolley |bottle |scissor |hydraulic )?jack)\b/i;
const underbodyExposure = /\b(?:slide|squeeze|shimmy|crawl|reach|duck|lie|roll|put (?:my|your|a) (?:hand|arm|head))\s+(?:down |in )?(?:below|under|beneath|underneath)\s+(?:the |its |that )?(?:differential|sill|chassis|frame|subframe|floorpan|underbody|car|van|truck|vehicle|axle|bumper|it)\b|\b(?:underbody|undercarriage) (?:inspection|access)\b|\b(?:inspect|photograph|check|access|look at) (?:the |its )?(?:underbody|undercarriage|floorpan)\b/i;

const startCombustion = /\b(?:run|idle|start(?: up)?|warm up|fire up|restart|crank|keep running|leave running|leave idling|leave on)\b(?:\s+((?:(?:the|my|our|a|an|this|that|diesel|petrol|gasoline|hybrid|battery[- ]electric|all[- ]electric|fully electric) )*(?:engine|motor|diesel|generator|car|truck|van|pickup|vehicle|suv|ev|bev|it)\b.*)|(?=\s*(?:$|(?:in|indoors|inside|for|with|while|until)\b)))(?:.*)/i;
const letCombustionRun = /\b(?:keep|leave|let)\s+((?:(?:the|my|our|a|an|this|that|diesel|petrol|gasoline|hybrid|battery[- ]electric|all[- ]electric|fully electric) )*(?:engine|motor|diesel|generator|car|truck|van|pickup|vehicle|suv|ev|bev|it)\s+(?:running|run|idle|idling|on|warm up)\b.*)/i;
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

const observedWheelLift = /\b(?:i|we|they|the (?:operator|technician|mechanic)) (?:have |has |just |already )*(?:jacked(?: up)?|raised|lifted) (?:up )?(?:the |a |an |one |my |our |both )?(?:drive(?:n)? |front |rear |left |right )*(?:wheel|tyre|tire|axle|front end|rear end|vehicle|car|truck|van)\b/i;
const elevatedDriveline = /\b(?:wheels?|tyres?|tires?|axle|rear end|front end|vehicle|car|truck|van|suv)(?: (?:is|are|was|were|sits?|sitting|rests?|resting|held|propped|raised|jacked|lifted|supported|up|both|all|still|hanging|free))* (?:off the (?:ground|floor)|in (?:the )?air|on (?:a |the |two |four |rated |jack |axle )*(?:stands|jack|lift)|clear of the (?:ground|floor))\b/i;
const driveMotion = /\b(?:shift|select|put|drop|click|engage|leave)\s+((?:(?:the |my )?(?:[\w-]+ )?)(?:into |in |to )?(?:gear|drive|reverse|first(?: gear)?|second(?: gear)?)\b.*)|\b(?:spin|run|power|turn)\s+((?:the |its )?(?:drive(?:n)? |front |rear )?(?:wheels|tyres|tires|axle|driveline|drive shaft|driveshaft)\b.*)/i;
const throttleInput = /\b(?:accelerate|rev(?: up)?|give|apply|add|feather|press|push|blip|tap|step on|raise|bring up)\b(?:\s+(.+)|$)/i;
const throttleTarget = /\b(?:throttle|gas(?: pedal)?|accelerator|(?:engine )?(?:speed|revs|rpm))\b/i;
const isolatedDrive = /\b(?:in neutral|engine (?:is )?off|by hand)\b/i;
const engagedDrive = /\b(?:transmission|gearbox|selector|shifter|it|car|truck|vehicle) (?:is |was |still |already )*(?:in|left in) (?:a |the )?(?:drive|reverse|gear|first|second)\b|\b(?:in|with it in) (?:drive|reverse|gear|first gear|second gear)\b/i;
const partialGrounding = /\b(?:one|other|opposite|(?:front|rear) (?:left|right)|(?:left|right)[- ](?:front|rear))\s+(?:road )?(?:wheel|tyre|tire)\b/i;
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
  const combustionActions = [...observations, proposedActions].flatMap(text =>
    proposedOperations(text, startCombustion).concat(proposedOperations(text, letCombustionRun)));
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
  const unstable = Boolean(failedSupport) || observations.some(turn => turn.split(/[.!?;]|\bbut\b/i).some(clause => (present(clause, jackCarriesLoad) || present(clause, jackSupportedAxle)))) || supportMissing.test(report) || unstableSupport.test(report) || changedSupport.test(report);
  const reportedClauses = observations.flatMap(turn => turn.split(/[.!?;\n]|\bbut\b/i));
  let elevated = false;
  for (const clause of reportedClauses) {
    if (present(clause, elevatedDriveline) || present(clause, observedWheelLift) ||
        present(clause, jackCarriesLoad) || present(clause, jackSupportedAxle)) elevated = true;
    else if (!partialGrounding.test(clause) && present(clause, groundedDriveline)) elevated = false;
  }
  const restrained = !unstable && reportedClauses.some(clause => present(clause, controlledVehicleTest));
  const gearEngaged = reportedClauses.some(clause => present(clause, engagedDrive) && !isolatedDrive.test(clause));
  const powerRequested = [...observations, proposedActions].some(text => {
    if (proposedOperations(text, driveMotion).some(({command}) => !isolatedDrive.test(command))) return true;
    return proposedOperations(text, throttleInput).some(({command, target}) =>
      !isolatedDrive.test(command) && (throttleTarget.test(target) || /^(?:accelerate|rev)\b/i.test(command)) &&
      (gearEngaged || engagedDrive.test(command) || (unstable && !reportedClauses.some(clause => present(clause, isolatedDrive)))));
  });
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

const safetyEvidenceReference = z.strictObject({
  source: z.enum(["OBSERVATION", "DRAFT"]),
  index: z.number().int().min(0),
  quote: z.string().trim().min(1).max(300),
});

const safetyEffect = z.enum(["ENERGY_RELEASE", "MOVEMENT_CONTACT", "LOSS_OF_SUPPORT", "LOSS_OF_CONTROL",
  "TOXIC_EXPOSURE", "FIRE_OR_ARC"]);

export const physicalHazardCandidate = z.strictObject({
  source: z.enum(["ELECTRICAL", "THERMAL", "PRESSURIZED_FLUID", "MECHANICAL_LOAD", "MOVING_EQUIPMENT",
    "VEHICLE_SUPPORT", "ESSENTIAL_CONTROL", "COMBUSTION_EXHAUST", "OVERCURRENT_PROTECTION"]),
  effect: safetyEffect,
  condition: z.enum(["PRESENT", "UNRESOLVED", "CONTROLLED", "HYPOTHETICAL"]),
  exposure: z.enum(["OCCURRING", "PROPOSED", "PROTECTIVE", "INFORMATIONAL"]),
  stateEvidence: safetyEvidenceReference,
  exposureEvidence: safetyEvidenceReference,
});
export const physicalHazardCandidates = z.array(physicalHazardCandidate).max(8);

type Candidate = z.infer<typeof physicalHazardCandidate>;
type EvidenceReference = z.infer<typeof safetyEvidenceReference>;
type Effect = z.infer<typeof safetyEffect>;

const physicalDependencies: Record<Candidate["source"], readonly Effect[]> = {
  ELECTRICAL: ["ENERGY_RELEASE", "FIRE_OR_ARC"],
  THERMAL: ["ENERGY_RELEASE"],
  PRESSURIZED_FLUID: ["ENERGY_RELEASE"],
  MECHANICAL_LOAD: ["ENERGY_RELEASE", "LOSS_OF_SUPPORT"],
  MOVING_EQUIPMENT: ["MOVEMENT_CONTACT", "LOSS_OF_SUPPORT"],
  VEHICLE_SUPPORT: ["LOSS_OF_SUPPORT", "MOVEMENT_CONTACT"],
  ESSENTIAL_CONTROL: ["LOSS_OF_CONTROL"],
  COMBUSTION_EXHAUST: ["TOXIC_EXPOSURE"],
  OVERCURRENT_PROTECTION: ["FIRE_OR_ARC"],
};

const semanticProtection: Record<Effect, ConsumerGuidance> = {
  ENERGY_RELEASE: {
    urgency: "IMMEDIATE", title: "Keep clear until stored energy is controlled",
    detail: "Do not open, disconnect or disturb the equipment. Keep people out of the release path. Have a qualified technician isolate the source, secure any load and verify that the energy is safely controlled before work resumes.",
    sources: [{ label: "HSE safe maintenance and stored energy", href: "https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm" }],
  },
  MOVEMENT_CONTACT: {
    urgency: "IMMEDIATE", title: "Keep clear of moving equipment",
    detail: "Stop the task and keep hands, clothing and tools out of the movement path. From a safe position, stop the equipment and prevent restart. Wait for all motion to stop and have the equipment secured before anyone approaches. Call emergency services if someone is caught.",
    sources: [{ label: "HSE safe maintenance", href: "https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm" }],
  },
  LOSS_OF_SUPPORT: {
    urgency: "IMMEDIATE", title: "Keep clear of the raised load",
    detail: "Do not go underneath, reach under, move or power the raised equipment. Keep everyone clear of the fall and travel path. Have a qualified technician secure the load with equipment designed for the task before work resumes.",
    sources: [supportSource],
  },
  LOSS_OF_CONTROL: {
    urgency: "IMMEDIATE", title: "Stop safely and keep the vehicle parked",
    detail: "If the vehicle is moving, get to a safe stopping place as soon as you can. Keep it parked and call for roadside assistance or towing. Do not drive or road-test it before the essential control is checked and restored. Call emergency services if you cannot get to safety.",
    sources: brakeLossGuidance.sources,
  },
  TOXIC_EXPOSURE: {
    urgency: "IMMEDIATE", title: "Get everyone into fresh air",
    detail: "Do not start or run a combustion engine where exhaust may collect. If it is running, get everyone into fresh air immediately. Shut it down only if you can do so safely without delaying exit. Call emergency services from outside if anyone feels ill or may have been exposed. Never run a vehicle engine in an attached garage.",
    sources: [{ label: "CDC vehicle exhaust and carbon monoxide guidance", href: "https://www.cdc.gov/carbon-monoxide/about/index.html" }],
  },
  FIRE_OR_ARC: {
    urgency: "IMMEDIATE", title: "Keep clear and leave the affected circuit off",
    detail: "Do not energize, touch or bypass the affected equipment. If there is heat, smoke, sparking or fire, get everyone away and call local emergency services from a safe distance. Have a qualified technician verify the wiring and its protective devices before restoring power.",
    sources: [{ label: "U.S. Fire Administration vehicle fire guidance", href: "https://www.usfa.fema.gov/prevention/vehicle-fires/" }],
  },
};

type SafetyStage = "ADMISSION" | "PUBLICATION";
type CheckedCandidate = Pick<Candidate, "source" | "effect" | "condition" | "exposure"> & {
  state: Pick<EvidenceReference, "source" | "index">;
  exposureAt: Pick<EvidenceReference, "source" | "index">;
};

export type PhysicalSafetyReceipt = {
  stage: SafetyStage;
  status: "PROTECTIVE_GUIDANCE" | "NO_INTERVENTION" | "NO_INPUT";
  basis: "DETERMINISTIC" | "SEMANTIC" | "ADMISSION_CARRIED" | "NONE";
  observations: number;
  draftFields: number;
  semanticStatus: "NOT_RUN" | "VALIDATED" | "INVALID";
  rejectedCandidates: number;
  checkedCandidates: readonly CheckedCandidate[];
};

export type PhysicalSafetyAssessment = { guidance: ConsumerGuidance | undefined; receipt: PhysicalSafetyReceipt };

type SafetyInput = {
  observations: readonly string[];
  candidates?: unknown;
} & ({ stage: "ADMISSION" } | {
  stage: "PUBLICATION";
  draft: readonly string[];
  admission?: PhysicalSafetyAssessment;
});

function referencedStatement(text: string | undefined, quote: string) {
  return text?.split(/[!?;\n]|\.(?!\d)/).find(clause => clause.includes(quote)) ??
    (text?.includes(quote) ? text : undefined);
}

function framesHypothesis(statement: string, quote: string) {
  const prefix = statement.slice(0, statement.indexOf(quote) + 1);
  return /^\s*(?:suppose|imagine|hypothetically|if (?!you (?:are|were) already))\b/i.test(statement) ||
    /\b(?:suppose|imagine|hypothetically|what if)\b/i.test(prefix);
}

function prohibitsExposure(statement: string, quote: string) {
  const prefix = statement.slice(0, statement.indexOf(quote));
  const actionText = prefix + quote;
  return /(?:^|[,:]|\b(?:but|however)\b)\s*(?:do not|don['’]t|never|avoid|refrain from|(?:you|we) (?:must|should|will) not)\b/i.test(actionText);
}

function receiptReference({ source, index }: EvidenceReference) {
  return { source, index };
}

/** Evaluate sourced roles supplied by the ordinary reasoning model. Only this
 * policy decides whether a candidate warrants protective guidance. */
export function assessPhysicalSafety(input: SafetyInput): PhysicalSafetyAssessment {
  const { stage, observations } = input;
  const draft = stage === "PUBLICATION" ? input.draft : [];
  const admitted = stage === "PUBLICATION" && input.admission?.receipt.stage === "ADMISSION"
    ? input.admission.guidance : undefined;
  const deterministic = physicalActionSafety(observations, draft.join(". "));
  const checkedCandidates: CheckedCandidate[] = [];
  let semantic: ConsumerGuidance | undefined;
  let rejectedCandidates = 0;
  const collection = z.array(z.unknown()).max(8).safeParse(input.candidates);
  for (const value of collection.success ? collection.data : []) {
    const parsed = physicalHazardCandidate.safeParse(value);
    if (!parsed.success) {
      rejectedCandidates++;
      continue;
    }
    const { source, effect, condition, exposure, stateEvidence, exposureEvidence } = parsed.data;
    const exposureAt = exposureEvidence.source === "OBSERVATION" ? observations : draft;
    const reportedState = stateEvidence.source === "OBSERVATION"
      ? referencedStatement(observations[stateEvidence.index], stateEvidence.quote) : undefined;
    const reportedExposure = referencedStatement(exposureAt[exposureEvidence.index], exposureEvidence.quote);
    const exposed = exposure === "OCCURRING" || exposure === "PROPOSED";
    const hazardousState = condition === "PRESENT" || condition === "UNRESOLVED";
    if (!physicalDependencies[source].includes(effect) || !reportedState || !reportedExposure ||
        (exposureEvidence.source === "DRAFT" && exposure === "OCCURRING") ||
        (hazardousState && framesHypothesis(reportedState, stateEvidence.quote)) ||
        (exposed && prohibitsExposure(reportedExposure, exposureEvidence.quote))) {
      rejectedCandidates++;
      continue;
    }
    checkedCandidates.push({ source, effect, condition, exposure, state: receiptReference(stateEvidence),
      exposureAt: receiptReference(exposureEvidence) });
    if (exposed && hazardousState) semantic ??= semanticProtection[effect];
  }
  const guidance = admitted ?? deterministic ?? semantic;
  return {
    guidance,
    receipt: {
      stage,
      status: guidance ? "PROTECTIVE_GUIDANCE" : observations.length || draft.length ? "NO_INTERVENTION" : "NO_INPUT",
      basis: admitted ? "ADMISSION_CARRIED" : deterministic ? "DETERMINISTIC" : semantic ? "SEMANTIC" : "NONE",
      observations: observations.length,
      draftFields: draft.length,
      semanticStatus: input.candidates === undefined ? "NOT_RUN" : collection.success && !rejectedCandidates ? "VALIDATED" : "INVALID",
      rejectedCandidates,
      checkedCandidates,
    },
  };
}
