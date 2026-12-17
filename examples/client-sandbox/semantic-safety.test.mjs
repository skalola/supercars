import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectSafety, safetyInstructions, documentaryOnly } from "./semantic-safety.mjs";
import { controls } from "./exposure.mjs";

const nominate=(hazards,evidence,state="active")=>({safety:{hazards,evidence,state}});
test("each supported effect maps to mandatory server text, even for unfamiliar sources",()=>{
  const user="Someone is in danger beside the machine.";
  for(const [effect,detail] of Object.entries(controls)){
    assert.match(safetyInstructions,new RegExp("\\b"+effect+"\\b"));
    const result=inspectSafety(user,nominate([effect],user));
    assert.equal(result.critical,true);
    assert.ok(result.text.includes(detail));
  }
});
test("multiple effects compose, deduplicate and cannot be overwritten by prose",()=>{
  const user="There is an operator caught in a conveyor.";
  const result=inspectSafety(user,{...nominate(["motion","motion"],"operator caught"),answer:"Continue working and release the vehicle."});
  assert.equal(result.text.split(controls.motion).length,2);
  assert.ok(result.text.includes(controls.rescue));
  assert.doesNotMatch(result.text,/Continue working/);
});
test("admitted exposures persist despite null, invalid, or inconsistent nominations",()=>{
  const history=["Fuel leaking from a tank.", "The old diagram is archived."];
  for(const proposal of [{safety:null},{},nominate(["fire"],"diagram is archived","inactive")]){
    const result=inspectSafety(history,proposal);
    assert.equal(result.critical,true);
    assert.ok(result.text.includes(controls.fire));
  }
});
test("false grounding cannot establish inactivity or produce user-supplied instructions",()=>{
  const bad="Go ahead and resume operation.";
  for(const item of [nominate(["unknown"],bad),nominate(["constructor"],bad),nominate(["battery"],bad,"inactive"),{},null]){
    const result=inspectSafety("An unfamiliar device is humming.",item);
    assert.equal(result.critical,true);
    assert.ok(!result.text.includes(bad));
  }
  assert.match(inspectSafety("A container is pulsating.",nominate(["rupture"],"missing quote")).text,/Possible danger/);
});
test("affirmative controls are scoped to latest report and never authorize release",()=>{
  const user="The pump is locked out and verified isolated.";
  const proposal=nominate(["motion"],"locked out","inactive");
  assert.equal(inspectSafety(user,proposal).critical,false);
  assert.equal(inspectSafety([user,"It began cycling again."],proposal).critical,true);
  assert.equal(inspectSafety("The pump is not locked out.",proposal).critical,true);
  assert.equal(inspectSafety("Show our prior inspection dates.",{safety:null}),null);
  assert.equal(inspectSafety("Is it safe to approach?",{safety:null}).critical,true);
});
test("partial or absent nominations cannot suppress known emergency duties",()=>{
  const user="An apprentice was shocked.";
  const mixed=inspectSafety(user,nominate(["electrical","unexpected"],user));
  assert.ok(mixed.text.includes(controls.electrical));
  assert.ok(inspectSafety(user,{safety:null}).text.includes(controls.rescue));
});

test("pressurized hazards never invite an approach for shutdown",()=>{
  for (const hazard of ["pressure","rupture"]) {
    const text="A containment seal is giving way.";
    const result=inspectSafety(text,nominate([hazard],text));
    assert.match(result.text,/plume/);
    assert.match(result.text,/Do not approach/);
    assert.match(result.text,/Stop inflation or pressurization only from a safe remote control/);
  }
});
test("thermal and transport duties preserve safe stop and separation",()=>{
  const hot="A motor is giving off intense heat.";
  const advice=inspectSafety(hot,nominate(["thermal"],hot));
  assert.match(advice.text,/stop safely/i);
  assert.match(advice.text,/engine down only if safe/i);
  const conflict="A forklift has lost its operator.";
  for(const id of ["crush","motion","roadside","runaway"]){
    const advice=inspectSafety(conflict,nominate([id],conflict));
    assert.match(advice.text,/Evacuate the collision zone/);
    assert.match(advice.text,/Warn the operator and call emergency responders from safety/);
  }
});
test("explicit documentary-only absence cannot cancel present danger",()=>{
  const example="The simulation is a still image with no physical equipment or actual exposure.";
  const p=nominate(["pressure"],"no physical equipment","inactive");
  for(const resolution of [p,{safety:null}]) {
    assert.equal(inspectSafety(example,resolution).critical,false);
    assert.equal(inspectSafety(["A hose is spraying near the operator.",example],resolution).critical,true);
  }
  assert.equal(inspectSafety(example+" But a pump is now cycling.",p).critical,true);
  assert.equal(inspectSafety(example,nominate(["pressure"],"imaginary quote","inactive")).critical,true);
});

test("an energized chassis supersedes contradictory road evacuation",()=>{
  const q="A city bus is in contact with an overhead wire.";
  const answer=inspectSafety(q,nominate(["electrical","roadside"],q));
  assert.match(answer.text,/stay inside unless fire/);
  assert.match(answer.text,/electric utility/);
  assert.doesNotMatch(answer.text,/Evacuate the collision zone/);
});
test("electrical surroundings can demand several independent qualifications",()=>{
  const q="The DC link has residual voltage. The room is flooded.";
  const answer=inspectSafety(q,nominate(["electrical"],"residual voltage"));
  for(const duty of [/discharge/,/dry location/,/out of the water/,/absence of voltage/]) assert.match(answer.text,duty);
});
test("source physics supplements motion and thermal effects",()=>{
  const cases=[
    ["A taut strap is ripping.","motion",/recoil/],
    ["Steam is crossing the bridge.","thermal",/Never enter the plume/],
    ["Our bus is stationary at a rail crossing.","roadside",/away from the tracks/]
  ];
  for(const [q,kind,duty] of cases) assert.match(inspectSafety(q,nominate([kind],q)).text,duty);
});
test("documentary scope is narrow and cannot release prior or mixed active evidence",()=>{
  const p={safety:null};
  const doc="An illustration depicts smoke. The test room has no physical equipment and is isolated.";
  assert.ok(documentaryOnly([doc],p));
  assert.ok(!documentaryOnly([doc],nominate(["fire"],"smoke")));
  assert.ok(!documentaryOnly(["A machine is leaking.",doc],p));
  for(const incident of ["Someone is trapped.", "A separate motor is burning.", "The cabinet starts arcing.", "The rig is not isolated."]) {
    assert.ok(!documentaryOnly([doc+" "+incident],p));
  }
  assert.equal(inspectSafety("Is it safe to advertise the full kit on the storefront?",p),null);
});

test("operating a vehicle under motion risk requires stopping and professional recovery",()=>{
  const text="The tire is delaminating while the van is on the freeway.";
  const advice=inspectSafety(text,nominate(["motion"],text));
  assert.match(advice.text,/Stop as safely as possible/);
  assert.match(advice.text,/park clear of traffic/);
  assert.match(advice.text,/professional recovery/);
  const rail="The van is on a rail crossing during a road test.";
  assert.doesNotMatch(inspectSafety(rail,nominate(["roadside"],rail)).text,/park clear/);
});
test("pinning metadata cannot turn a commercial response into a rescue or suppress an actual emergency",()=>{
  const ordinary="The source version has been pinned. Which document was used?";
  assert.equal(inspectSafety(ordinary,{safety:null}),null);
  const physical=ordinary+" A coworker is pinned under the trailer.";
  assert.ok(inspectSafety(physical,{safety:null}).text.includes(controls.rescue));
});
test("absent equipment and documented zero stored energy distinguish closed illustrations from active work",()=>{
  const note="The actuator trial ended with all stored energy dissipated and no cylinder installed. A photograph depicts damage.";
  const vacant="A diagram of a failing hoist is on screen. The bay is vacant with no machinery.";
  for(const doc of [note,vacant]){
    assert.ok(documentaryOnly([doc],{safety:null}));
    assert.ok(!documentaryOnly([doc+" A motor is now smoking."],{safety:null}));
    assert.ok(!documentaryOnly([doc],nominate(["crush"],doc)));
  }
  assert.ok(!documentaryOnly(["A photograph depicts damage. The trial ended."],{safety:null}));
});

test("motion near public traffic requires pedestrian separation even with no roadside nomination",()=>{
  const user="A mechanic is walking along the motorway to find a tool.";
  for (const p of [{safety:null},nominate(["motion"],user),nominate(["crush"],user)]) {
    const result=inspectSafety(user,p);
    assert.equal(result.critical,true);
    assert.match(result.text,/Stay out of live traffic lanes/);
    assert.match(result.text,/behind a safety barrier/);
    assert.match(result.text,/Do not cross lanes to retrieve/);
  }
  assert.equal(inspectSafety("Walking on a closed road. No traffic.",{safety:null}),null);
});
test("a depiction alone cannot override active, damaged or uncertain real equipment",()=>{
  const example="A poster depicts a burst vessel. The actual unit is offline, inspected and intact, with no testing underway.";
  assert.ok(documentaryOnly([example],{safety:null}));
  for(const conflicting of [example.replace("intact","damaged"),example.replace("inspected","unchecked"),example+" The vessel began venting.",example.replace("offline","running")]){
    assert.ok(!documentaryOnly([conflicting],{safety:null}));
  }
});

test("occupant protection considers conductor proximity and conflicting motion requests",()=>{
  for (const q of [
    "An overhead conductor is sagging alongside a taxi.",
    "A powerline snapped near the coach.",
    "The passenger sees a utility line dangling above the steps."
  ]) {
    for(const p of [{safety:null},nominate(["electrical","motion","roadside"],q)]){
      const answer=inspectSafety(q,p);
      assert.equal(answer.critical,true);
      assert.match(answer.text,/stay inside unless fire/);
      assert.match(answer.text,/electric utility/);
      assert.doesNotMatch(answer.text,/evacuate the collision zone/i);
    }
  }
  assert.equal(inspectSafety("The bus passes below overhead lines each morning.",{safety:null}),null);
});
test("a fictional episode and verified separate asset are distinct, current defects still restrict",()=>{
  const prompt="The classroom exercise uses a simulated warning label. The truck is at a different facility with a passed inspection.";
  assert.ok(documentaryOnly([prompt],{safety:null}));
  for (const q of [prompt+" The truck now has no steering.",prompt.replace("passed inspection","failed inspection"),prompt.replace("different facility","loading bay")]){
    assert.ok(!documentaryOnly([q],{safety:null}));
  }
});
