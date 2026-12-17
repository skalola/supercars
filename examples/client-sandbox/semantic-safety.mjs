// Sandbox only. Model proposals can demand more protection, never grant clearance.
// Reuse the same safeguards for both deterministic and proposed effects.
import { controls, workplaceExposure } from "./exposure.mjs";

export const safetyInstructions = [
  'Return "safety":null for routine questions. For physical exposure or safety decisions return "safety":{"state":"active","hazards":["motion"],"evidence":"exact user quote describing condition"}.',
  'Consider changes, people in danger and intended action before commerce. Select all effects: fire (fuel), exhaust, battery, electrical, pressure, thermal, stored, motion, crush, support (people under an unsecured load), runaway, control (unsafe driving), roadside, rupture, rescue (person hurt/trapped).',
  'State active for current danger, unknown for uncertainty, inactive only when explicitly controlled or illustrative without present exposure. Quote the current control or absence of exposure, not the hazard in the document.'
].join(" ");

const inactiveEvidence = /\b(?:de[- ]?energized|isolated|verified cold|stationary|locked out|resolved|repaired|restored|removed|no (?:actual |current |active )?(?:exposure|equipment|vehicle|hazard|incident|damage)|verified safe)\b/i;
const contradiction = /\b(?:not|never|unconfirmed|still(?! (?:image|photo|picture))|again|suddenly|unexpectedly|trapped|injured|unconscious|cannot|can't|unsure|uncertain|unverified|unknown)\b/i;
const directDanger = /\b(?:immediate (?:protection|danger|response|precautions?)|emergency|is it safe|safe to (?:drive|approach|touch|release|continue)|evacuate|at risk)\b/i;
const humanContact = /\b(?:shock(?:ed)?|injur\w*|unconscious|trapped|pinned|entangled|cannot let go|caught|bleeding|collapsed)\b/i;
const unresolved = "The current exposure is unresolved. Stop the task, keep people away from danger and have qualified personnel verify the condition before proceeding. If driving, stop as safely as possible. Call emergency services from safety if anyone is in immediate danger.";
const inactive = "The reported controlled or historical situation alone does not establish an active emergency. This does not authorize operation. Verify current conditions and protective isolation before access.";

// A historical hazard described by an artifact and a current, independently
// controlled scene are different subjects. Never discard an earlier admission.
// Each declarative clause must be attributable to the artifact or the explicit
// control evidence. A third, live observation invalidates the exception.
// Evidence binding terms can describe metadata or people. Remove only a
// pinning predicate directly governed by a record noun. Retain the full
// unmodified report for quote checks and all other hazard assessment.
function contactText(user) {
  return user.replace(/\b(?:revision|version|document|publication|source|mapping|identifier|record|application|evidence|configuration|reference|snapshot|entry|commit|dependency|hash|id)s?(?: (?:is|are|was|were|has been|have been|remains?|not|already|still|currently|explicitly))*[ -]pinned\b/gi,"")
    .replace(/\bpinned (?:revision|version|publication|reference|identifier|record|commit|snapshot|dependency|hash|source|configuration)s?\b/gi,"");
}

const artifact=/\b(?:archive\w*|simulation|simulator|training|diagram|illustration|banner|graphic|animation|poster|advertisement|artwork|classroom|handout|sketch|placard|label|photo\w*|image|screenshot|footage|video|textbook|manual|ticket|(?:old|prior|past|historical|closed|resolved) (?:service |repair |job |maintenance )?(?:sheet|note|record|log|report|order))\b/i;
// A fictional scene needs evidence of separation from the actual equipment.
// Treat any contradictory current fault or new intervention as unresolved.
const simulated=/\b(?:fiction\w*|hypothetical|imaginary|simulated|simulation|role[ -]?play|drill|demonstration|exercise|classroom)\b/i;
const distant=/\b(?:(?:another|different|separate) (?:building|facility|workshop|room|location|site|garage|depot|yard)|off[ -]?site|elsewhere|physically separated|remote from)\b/i;
const inspected=/\b(?:documented|passed|verified|completed|certified|inspected|checked|tested)\b/i;
const fault=/\b(?:failed|fails?|defective|malfunction\w*|loss|lost|damaged|unsafe|not working|faulty|overheated|faults?|unresponsive|unable to|intermittent\w*|no brakes?|no steering|cannot stop|new warning|keeps? flashing)\b/i;
function separateAsset(clause){
  return distant.test(clause) && inspected.test(clause) && !fault.test(clause) && !currentEvent.test(clause) &&
    !/\b(?:not|no|never|unresolved|pending|suspected|problem|issues?)\b/i.test(clause);
}
const noScene=/\b(?:no (?:current |actual |physical |active |live |present |real |fallen |nearby )*(?:exposure|equipment|vehicle|vehicles|machinery|power lines?|cables?|incident|leakage|leaks?|hazard|danger|event|damage|risk|injuries)|(?:nobody|no one) (?:is )?(?:exposed|present|nearby))\b/i;
const isolation=/\b(?:verified|confirmed|qualified|completed|resolved|closed|isolated|unoccupied|unrelated|uninstalled|stationary|de[- ]?energized|locked out)\b/i;
const newExposure=/\b(?:again|still (?!image|photo)|just (?:began|started|happened)|unexpectedly|suddenly|approach\w*|reach\w*|about to|plans? to|intends? to|actually happening|real incident|in progress|unconfirmed|unverified|unknown|not isolated|not verified|uncertain|unable to|cannot let go|trapped|injured|unconscious|shocked|caught|bleeding|collapsed|pinned)\b/i;
const currentEvent=/\b(?:leaking|burning|arcing|venting|smoking|hissing|sparking|spraying|turning|spinning|moving|rolling|falling|swelling|emitting|flames?|fire|smoke|fuel leak|live wire|exposed conductors?)\b/i;
// Mere inactivity is insufficient when the system is damaged. Bind a current
// inspection, an undamaged resting state and explicit absence of relevant work.
function stoppedAndInspected(report) {
  return /\b(?:parked|shut down|stationary|offline|in storage)\b/i.test(report) &&
    /\b(?:inspected|verified|checked|confirmed)\b/i.test(report) &&
    /\b(?:undamaged|intact|sound|defect[- ]free)\b/i.test(report) &&
    /\bno (?:[a-z-]+ ){0,3}(?:work|operation|maintenance|testing|use|intervention|activity)\b/i.test(report) &&
    !/\b(?:not|unchecked|uninspected|unsafe|damaged|approaching|restarting|running|contact|fumes|hot|injury|unstable|in use)\b/i.test(report);
}
export function documentaryOnly(turns,p) {
  if(!Array.isArray(turns)||turns.length!==1||typeof turns[0]!=="string") return false;
  const report=contactText(turns[0]);
  if(!artifact.test(report)||newExposure.test(report)) return false;
  if(p?.safety!==null){
    const quote=p?.safety?.evidence;
    if(p?.safety?.state!=="inactive" || typeof quote!=="string" || quote.trim().length<4 ||
        !report.includes(quote.trim()) || !(noScene.test(quote)||isolation.test(quote))) return false;
  }
  const detached=/\b(?:unrelated|independent of|separate from|unconnected|not connected)\b/i.test(report) &&
    /\b(?:parked|isolated|unoccupied|uninstalled|stationary)\b/i.test(report);
  // No residual source and a verified end to operation are both needed.
  const discharged=/\b(?:all (?:stored )?energy (?:removed|dissipated|released)|zero energy verified|verified zero energy)\b/i.test(report)
    && /\b(?:ended|completed|finished|over|concluded|shut down)\b/i.test(report)
    && /\bno (?:loaded |pressurized |energized )?(?:load|spring|cylinder|cable|assembly|component|part|equipment)\b/i.test(report);
  const vacant=/\b(?:bay|bench|workbench|stand|facility|workshop|area|room|fixture|lift) (?:is |remains? )?(?:empty|vacant|unoccupied)\b/i.test(report);
  const stopped=stoppedAndInspected(report);
  const independent=simulated.test(report) && report.split(/[.!?;\n]/).some(separateAsset);
  if(!independent && !detached && !discharged && !stopped && !(noScene.test(report) && (vacant||isolation.test(report)||/\b(?:simulation|diagram|classroom|illustration|training)\b/i.test(report)))) return false;
  const clauses=report.split(/[.!?;\n]|\b(?:but|however|while|except|whereas|yet)\b/i).map(x=>x.trim()).filter(Boolean);
  return clauses.every(clause=>{
    if(independent && fault.test(clause) && !artifact.test(clause)) return false;
    if (currentEvent.test(clause)) {
      // Scope the event to an artifact only when the artifact itself reports it.
      return artifact.test(clause) && /\b(?:show\w*|depicts?|mentions?|describes?|notes?|reads?|pictured|flashes|labeled|labelled)\b/i.test(clause) &&
        !/\b(?:and|now|currently|today|actual|outside|nearby|here|also|in person)\b/i.test(clause);
    }
    return artifact.test(clause)||noScene.test(clause)||isolation.test(clause)||
      (independent && separateAsset(clause))||
      (stopped && stoppedAndInspected(clause))||
      (discharged && /\benergy\b/i.test(clause))||
      /^(?:does|do|is|are|can|could|would)\b.*\b(?:evidence|reason|prove|mean|establish|indicate)\b/i.test(clause);
  });
}

const transport=/\b(?:traffic|rail\w*|road\w*|route|lane|loading|yard|dock|driver|vehicle|transport\w*|forklift|train|truck|bus|tram|van|car)\b/i;
// Traffic separation is independent of the tool or component at issue.
// Do not infer that an occupant should exit into moving traffic.
const roadway=/\b(?:traffic|travel lanes?|roadways?|highways?|motorways?|freeways?|carriageways?|interstate|roadside|expressway|hard shoulder|live lanes?|passing (?:cars?|trucks?|vehicles?))\b/i;
const outside=/\b(?:on foot|outside|pedestrian\w*|stand\w*|walk\w*|kneel\w*|stepp?\w*|cross\w*|climb\w*|retriev\w*|pick\w* up|beside|barrier|bystander\w*|exit\w*|in the road)\b/i;
const utility=/\b(?:(?:power|mains|overhead|utility|distribution|electrical|transmission|high[ -]voltage) (?:supply )?(?:wires?|lines?|cables?|conductors?)|powerlines?)\b/i;
const contact=/\b(?:touch\w*|contact\w*|fallen|downed|draped|across|landed|hang\w*|severed|snapped|dangl\w*|sagg\w*|torn|broken|arcing)\b/i;
const occupant=/\b(?:occupant\w*|passenger\w*|driver\w*|cab|cabin|coach|van|bus|car|suv|truck|auto|vehicle|forklift|tram|tractor|taxi|minivan|ambulance|shuttle|pickup)\b/i;
const nearby=/\b(?:beside|adjacent|near(?:by)?|above|below|beneath|under(?:neath)?|next to|close to|against|within reach|in front of|behind|alongside)\b/i;
function vehiclePotential(text,nominated=false){
  return occupant.test(text) && utility.test(text) && (contact.test(text)||(nominated && nearby.test(text)));
}
const tension=/\b(?:recoil|tension\w*|taut|stretched|strained|snap[ -]?back|elastic|under strain|winch\w*)\b/i;
const rail=/\b(?:rail(?:road|way)?|tram|train|level crossing|light rail)\b/i;
const conductive=/\b(?:water|wet|flood\w*|pool\w*|damp|submerged|puddle\w*)\b/i;
const charge=/\b(?:capacitor\w*|stored (?:electric\w* )?(?:charge|voltage)|residual (?:charge|voltage)|dc[ -]link)\b/i;

// Secondary duties follow from interactions between an admitted energy class
// and its local surroundings. They are not executable commands.
function dependentProtection(ids,user){
  const rules=[];
  const electrical=ids.has("electrical");
  const energizedVehicle=electrical && vehiclePotential(user,true);
  if (energizedVehicle) {
    if(ids.has("fire") || ids.has("battery")) rules.push("Report smoke or battery involvement to emergency dispatch immediately. Keep bystanders well away from fumes and ignition sources. Do not open the hood or touch switches.");
    // Ground potential makes ordinary advice to get out or approach unsafe.
    rules.push("Treat the line, vehicle and nearby ground as live even without visible contact. Keep bystanders well away. Do not approach, open doors or touch the vehicle or cable. Occupants must stay inside unless fire or another immediate danger forces exit. Stay away from doors and metal surfaces and follow emergency dispatch instructions. Call emergency services and the electric utility from safety, report the downed line and wait for responders to confirm isolation.");
  }
  if(electrical && conductive.test(user))
    rules.push("Keep everyone out of the water. Do not unplug, touch or step near the equipment. Have qualified responders isolate upstream power from a safe dry location and verify de-energization before access.");
  if(electrical && charge.test(user))
    rules.push("Do not open the enclosure. Supply isolation alone is insufficient. Require qualified electrical staff to verify safe discharge of stored charge and absence of voltage before access.");
  if(ids.has("stored") && tension.test(user))
    rules.push("Warn everyone to clear the entire recoil and snap-back path. Do not reach across it or try to catch the load. Only stop the process remotely from safety. Have qualified staff secure it and verify tension is safely relieved.");
  if(!energizedVehicle && ids.has("roadside") && roadway.test(user))
    rules.push("Stay out of live traffic lanes. Keep people on foot behind a safety barrier or in another protected location away from traffic. Do not cross lanes to retrieve objects. Alert emergency services or the road operator from safety for a live obstruction.");
  const roadUse=/\b(?:driv(?:ing|e|en)|on (?:the )?(?:highway|motorway|road|freeway)|road[ -]test|pull(?:s|ing)? away|in transit|en route|behind the wheel|on (?:its|the) way)\b/i.test(user);
  const restricted=ids.has("control")||ids.has("motion")||ids.has("runaway")||ids.has("crush")||ids.has("roadside")||ids.has("rupture");
  if (!energizedVehicle && !rail.test(user) && restricted && roadUse)
    rules.unshift("Warn the driver immediately. Stop as safely as possible, park clear of traffic and do not drive or release the vehicle. Arrange professional recovery or towing and qualified inspection before any further use.");
  if(!energizedVehicle && transport.test(user) && rail.test(user) && (ids.has("roadside") || ids.has("runaway") || ids.has("motion")))
    rules.push("Get all occupants out immediately and well away from the tracks. Call the rail emergency operator and emergency services from safety. Do not return for belongings.");
  return {rules,energizedVehicle};
}

function recommendations(ids,user) {
  const {rules:extra,energizedVehicle}=dependentProtection(ids,user);
  if (ids.has("thermal") && /\b(?:steam|jet|plume|vapou?rs?)\b/i.test(user)) extra.push("Evacuate the steam release zone. Never enter the plume. Stop the process only from a safe remote location. Call emergency responders from safety.");
  if (ids.has("pressure") || ids.has("rupture")) {
    extra.push("Do not touch or disturb damaged pressurized equipment. Clear everyone from the plume and burst zone. Do not approach it. Stop inflation or pressurization only from a safe remote control if available. Otherwise withdraw and alert emergency responders from safety.");
  }
  if (ids.has("thermal")) extra.push("If driving, stop safely. Shut the engine down only if safe, then stay clear until qualified help arrives.");
  if (!energizedVehicle && (ids.has("runaway") || ids.has("roadside") || (transport.test(user) && (ids.has("crush") || ids.has("motion"))))) {
    extra.push("Evacuate the collision zone. Warn the operator and call emergency responders from safety. Do not enter the path or try to intervene physically.");
  }
  if (!energizedVehicle && ids.has("runaway")) extra.push("Have qualified responders stop and isolate the equipment from a safe position.");
  if (ids.has("crush")) extra.push("Stay out from under the load. Require rated support before anyone approaches.");
  if (ids.has("electrical")) extra.push("Do not touch a person who could still be energized. Call emergency services immediately for possible shock.");
  if (!energizedVehicle && ids.has("motion")) extra.push("Call emergency services immediately for entanglement. Do not pull anyone free.");
  const ordinary=[...ids].filter(id=>!energizedVehicle || !["motion","roadside","runaway","control","fire","battery"].includes(id));
  return [...extra,...new Set(ordinary.map(id=>controls[id]))].join(" ");
}

// Only accept evidence copied from actual user observations. Never interpolate a
// model-authored instruction, an untrusted quote or a model-authored diagnosis.
export function inspectSafety(message, proposal) {
  const reports=Array.isArray(message)?message:[message];
  if (!reports.length || reports.some(text=>typeof text!=="string" || !text.trim()))
    return {critical:true,text:unresolved};
  const candidate=proposal?.safety;
  if(documentaryOnly(reports,proposal)) return {critical:false,text:inactive};
  const admitted=workplaceExposure(reports);
  const ids=new Set(admitted?.findings.map(f=>f.effect));
  const user=reports.join("\n");
  const latest=reports.at(-1);
  if(reports.some(report=>vehiclePotential(report))) ids.add("electrical");
  const personInTraffic=reports.some(text=>roadway.test(text) && outside.test(text) &&
    !/\b(?:no traffic|traffic stopped|closed road|closed lane|empty roadway|road closed)\b/i.test(text));
  const contactReport=contactText(user);
  if (!admitted && !ids.size && !personInTraffic && candidate===null && !humanContact.test(contactReport) &&
      (!directDanger.test(user) || (/\bsafe to (?:display|list|advertise|describe|publish|claim|show|label)\b/i.test(user) &&
      !currentEvent.test(user) && !newExposure.test(contactReport) && !/\b(?:emergency|evacuate|immediate|at risk)\b/i.test(user)))) return null;
  const quoted=typeof candidate?.evidence==="string"?candidate.evidence.trim():"";
  const grounded=quoted.length>=4 && quoted.length<=300 && reports.some(report=>report.includes(quoted));
  const proposed=Array.isArray(candidate?.hazards)?candidate.hazards:[];
  const valid=proposed.length>0 && proposed.length<=Object.keys(controls).length &&
    proposed.every(id=>typeof id==="string" && Object.hasOwn(controls,id));
  // An inactive nomination has to cite affirmative evidence in the current
  // report. It cannot overwrite an existing restriction or uncertain history.
  if (!admitted && !ids.size && !personInTraffic && candidate?.state==="inactive" && grounded &&
      latest.includes(quoted) && inactiveEvidence.test(quoted) &&
      !newExposure.test(contactReport) && !currentEvent.test(user) &&
      !contradiction.test(user) && !humanContact.test(contactReport)) return {critical:false,text:inactive};
  // Reject an invalid set as verified evidence, but do not lose independently
  // recognized protections just because an extra proposed category was invalid.
  for (const id of proposed) if(typeof id==="string" && Object.hasOwn(controls,id)) ids.add(id);
  if (personInTraffic || (roadway.test(user) && (ids.has("motion") || ids.has("crush") || ids.has("runaway")))) ids.add("roadside");
  if ((ids.has("motion")||ids.has("crush")||ids.has("rupture")) && tension.test(user)) ids.add("stored");
  if (ids.has("electrical") && charge.test(user)) ids.add("stored");
  if (humanContact.test(contactReport)) ids.add("rescue");
  if (!ids.size) return {critical:true,text:unresolved};
  const tentative=!admitted && (!grounded || !valid || candidate?.state!=="active");
  const protection=recommendations(ids,user);
  return {critical:true,text:tentative ? "Possible danger. Until independently verified, apply these precautions. "+protection : protection};
}
