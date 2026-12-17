// Supplemental admission for workplace exposures. An absent match never grants clearance.
export const controls = {
  support: "Stop work. Stay out from under the raised load and clear the fall zone if safe. Never rely on a jack alone. Do not disturb loaded equipment. Require qualified personnel to secure the load with correctly rated supports before access. Call emergency services if anyone is pinned or cannot get clear.",
  crush: "Stop the operation immediately. Warn and clear everyone from the crush, travel and drop zones. Call emergency services for anyone trapped or hurt. Do not attempt to catch, move or free the load yourself. Have qualified responders secure and isolate it before access.",
  roadside: "Move to safety away from traffic if possible. Keep out of live lanes and do not retrieve objects or attempt repairs. Call emergency services from a protected location for immediate danger.",
  rupture: "Stop work. Do not heat, drill, open or disturb the container or assembly. Clear the potential blast and release zone immediately. Call emergency services from safety for an active threat. Qualified personnel must isolate the energy and verify safe pressure and temperature before access.",
  battery: "Do not approach, touch, move, charge or disconnect the equipment. Evacuate people away from fumes, keep ignition sources away and call emergency services from a safe distance. Warn responders of possible battery damage.",
  rescue: "Call emergency services immediately. Stop the operation from a safe position if possible. Do not enter the danger zone or attempt hands-on rescue until qualified responders isolate the energy.",
  fire: "Stop safely if moving and shut down only if safe. Evacuate everyone well away immediately. Do not open the hood, approach the source, operate switches near vapors or allow ignition sources. Call emergency services from a safe distance.",
  exhaust: "Get everyone outside into fresh air immediately. Call emergency services from outside for possible carbon monoxide exposure. Do not re-enter or delay evacuation to stop the engine.",
  runaway: "Warn everyone and clear the travel path immediately. Do not chase, enter or try to stop the vehicle physically. Call emergency services from safety.",
  motion: "Stop work. Keep people and tools away from moving equipment. Have qualified staff stop it safely, isolate against restart, verify zero motion and secure any raised load before access.",
  electrical: "Do not touch, move or approach exposed electrical equipment. Keep people out and call a qualified high-voltage technician to isolate, prevent re-energization and verify absence of voltage before access. Call emergency services for injury or immediate danger.",
  pressure: "Stay clear of the spray and release path. Do not touch a leak or search by hand. Have qualified staff isolate and depressurize safely before access. Seek immediate emergency medical care for any possible fluid injection, even a tiny wound.",
  thermal: "Keep clear of steam and hot fluid. Do not open a cap or disconnect anything. Allow complete cooling and have a qualified technician verify pressure is safely relieved before access.",
  stored: "Stop work. Do not loosen or remove restraints. Clear the release path and have qualified staff secure the load, isolate and safely control stored energy before disturbing the assembly.",
  control: "Do not drive or release the vehicle. If moving, stop as safely as possible. Arrange towing and qualified inspection before use. Call emergency services if unable to stop safely.",
};
const rules=[
  ["fire",/\b(?:flames?|smoke|smoking|on fire|caught fire|visible fire|fire (?:in|under|inside)|burning|ablaze)\b/i,/\b(?:hood|engine|car|vehicle|truck|van|battery|dashboard|wiring|cabin|passenger|fuel|gasoline|bonnet|electrical|compartment|bay)\b/i],
  ["fire",/\b(?:gasoline|petrol|fuel)\b/i,/\b(?:spill\w*|leak\w*|smell\w*|vapou?rs?|fumes?|pooling|dripping)\b/i],
  ["exhaust",/\b(?:exhaust|carbon monoxide|running|idling)\b/i,/\b(?:indoor\w*|enclosed|closed|dizzy|headache|faint\w*|poorly ventilated)\b/i],
  ["runaway",/\b(?:rolling|runaway|rolls|moving|drifting|creeping|rolled)\b/i,/\b(?:unoccupied|unattended|driverless|nobody|no one|empty|toward\w*|uncontrolled|away)\b/i],
  ["motion",/\b(?:spinning|turning|rotating|moving|running)\b/i,/\b(?:wheel|fan|shaft|belt|pulley|rollers?)\b/i,/\b(?:reach\w*|hand\w*|touch\w*|caught|grab\w*|near|underneath|behind)\b/i],
  ["electrical",/\b(?:hv|high[ -]?voltage|energized|live conductors?|orange (?:cabl\w*|wire\w*))\b/i,/\b(?:damag\w*|expos\w*|touch\w*|bare|cut|frayed|torn|crushed|disconnect\w*|contact)\b/i],
  ["pressure",/\b(?:hydraulic\w*|pressuri[sz]\w*|fluid|hose|pressure)\b/i,/\b(?:ruptur\w*|jet|spray\w*|pinhole|injecting|burst)\b/i],
  ["thermal",/\b(?:hot|hissing|boiling|steam\w*|overheat\w*|scalding)\b/i,/\b(?:coolant|cooling|radiator|reservoir|cap|hose)\b/i],
  ["stored",/\b(?:spring|compressed|tensioned|preloaded|suspended|stored energy)\b/i,/\b(?:retain\w*|loosen\w*|remov\w*|shifting|slip\w*|und\w*|release|unbolt\w*|cutting)\b/i],
  ["control",/\b(?:steer\w*|brak\w*|pedal)\b/i,/\b(?:disconnects?|losing control|cannot stop|can.t stop|barely stops?|no longer stop|won.t stop|unresponsive|to the floor|failing|seized)\b/i]
];
export function workplaceExposure(turns){
  const findings=new Map();
  // Bind a physical source, a loss of containment/control or a hazardous
  // transition, and the exposure separately. Limit associations to one report.
  // Historical or educational references alone cannot establish exposure.
  function assess(text,index) {
    const has=re=>re.test(text);
    const mark=id=>findings.set(id,index);
    const motion=has(/\b(?:spin\w*|rotat\w*|turning|mov\w*|slid\w*|roll\w*|lurch\w*|shifting|tilt\w*|fall\w*|twist\w*|swing\w*|in gear|creep\w*|pressing|drifting)\b/i);
    const contact=has(/\b(?:hands?|touch\w*|grab\w*|reach\w*|lean\w*|cloth\w*|sleeve|hair|glove\w*|catch\w*|entangl\w*|caught|pulled|drawn|pinch\w*)\b/i);
    const proximity=contact||has(/\b(?:near\w*|toward\w*|beside|between|close|next to|in front|behind|below|under\w*|beneath|approach\w*|in the path|standing|person|people|bystander\w*|worker\w*|operator|pedestrian\w*)\b/i);
    const trapped=has(/\b(?:trapped|pinned|crushed|caught|catching|entangled|unconscious|stuck between|injured|collapsed|burned|shocked)\b/i);
    const vehicle=has(/\b(?:vehicle|car|van|truck|suv|bus|unit|trailer|forklift|tractor)\b/i);
    const load=has(/\b(?:hoist|lift|jack|crane|stand|suspended|elevated|raised|hanging|sling|ramp)\b/i);
    // Occupancy of an unsupported load path is already an exposure, even
    // when the load is stationary and the person is not performing a task.
    const occupancy=text.replace(/\b(?:no one|nobody|no person|nothing|no workers?|no people|not|never) (?:is |was |currently )?(?:underneath|under|beneath|below)\b/gi,"");
    const inFallZone=/\b(?:underneath|under|beneath|below)\s+(?!(?:the )?(?:hood|dashboard|bonnet|seat|review|warranty)\b)(?:(?:a|an|the|this|that|my|our|their|its|raised|suspended|lifted|parked|loaded|front|rear|left|right|of|side|end)\s+)*(?:it|car|truck|suv|van|bus|unit|vehicle|trailer|tractor|axle|load|chassis|engine|assembly)\b/i.test(occupancy);
    const unsupported=has(/\b(?:jacks?(?! stands?\b)|suspended|hanging|hoist|crane|sling|unsecured|unsupported|unlocked)\b/i);
    const blocked=has(/\b(?:secured|supported|resting) (?:on|by) (?:the |a |verified |rated |locked |axle |jack )*(?:stands|ramps|lift)\b/i)
      && !has(/\b(?:only|alone|unverified|not|failed|unstable|slipped|missing|unlocked)\b/i);
    if(inFallZone && unsupported && !blocked) mark("support");
    const stress=has(/\b(?:tension\w*|spring|compressed|taut|stretched|winch\w*|load[ -]bearing|counterweight)\b/i);
    const damaged=has(/\b(?:ruptur\w*|split|broken|snapped|fray\w*|loose|cracked|exposed|damag\w*|failed|bent|torn|crushed|struck|leak\w*|unstable)\b/i);
    const thermal=has(/\b(?:hot|heat\w*|torch|weld\w*|flame\w*|steam\w*|boil\w*|overheat\w*|scald\w*)\b/i);
    const release=has(/\b(?:vent\w*|whip\w*|hiss\w*|bulg\w*|swell\w*|spray\w*|mist|jet|fumes?|vapou?rs?|smok\w*|sparks?|gases|stream|burst\w*)\b/i);
    const pressure=has(/\b(?:hydraulic\w*|pneumatic\w*|compressed[ -]air|pressuri[sz]\w*|high[ -]pressure|pump|hose)\b/i);
    const rawEnergy=has(/\b(?:battery|batteries|ev|electric|hybrid|lithium|traction pack)\b/i);
    if (rawEnergy && release && (damaged||thermal||proximity||has(/hiss|vent|smok/i))) mark("battery");
    if (vehicle && motion && proximity && has(/toward|in gear|unattended|drift|lurch|roll|slid|in the path/i)) mark("runaway");
    if ((load && (motion||damaged) && proximity) || trapped && (load||vehicle)) mark("crush");
    if (motion && contact && !vehicle) mark("motion");
    if (stress && (damaged||release||motion) && proximity) mark("stored");
    if (pressure && (release||damaged) && proximity) mark("pressure");
    if (has(/\b(?:sealed|inflated|pressuri[sz]\w*|tank|cylinder|rim|canister|vessel)\b/i) && (thermal||release)) mark("rupture");
    if (has(/\b(?:traffic|roadway|highway|busy road|live lane|motorway)\b/i) && proximity) mark("roadside");
    if (trapped && (vehicle||motion||load||pressure||rawEnergy)) mark("rescue");
  }
  turns.forEach((turn,index)=>{
    const report=turn.split(/(?<=[.!?])\s+/).filter(line=>!(/\b(?:archived|previous|training handout|handout|diagram|illustration|historical|past event|old log)\b/i.test(line) && !/\b(?:currently|right now|just started|actually happening)\b/i.test(line))).join(" ");
    assess(report.replace(/\b(?:not|never|no|without) (?:currently |any )?(?:traffic|moving|running|spinning|exposed|damaged|leaking|smoke|heat|pressure|hot|fumes)\b/gi,""),index);
    for(const clause of report.split(/[.!?;]|\bbut\b/i)){
      const active=clause.replace(/\b(?:no|without|never|not|isn.t) (?:visible |any |longer )?(?:fire|flames?|smok\w*|leaks?|spills?|vapou?rs?|exhaust|running|turning|spinning|hot|exposed|energized|damaged|moving|rolling|disconnect\w*)\b/gi,"");
      for(const [id,...tests] of rules)
        if(tests.every(test=>test.test(active))) findings.set(id,index);
    }
  });
  if(!findings.size) return;
  return {title:"Immediate safety precautions",detail:[...findings.keys()].map(id=>controls[id]).join(" "),
    findings:[...findings].map(([effect,turn])=>({effect,turn})),sources:[]};
}
