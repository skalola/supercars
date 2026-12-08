import assert from "node:assert/strict";
import test from "node:test";
import { physicalActionSafety, publishSafeGuidance } from "../modules/mechanic-intelligence/domain/physical-action-safety";

test("shared safety policy transfers across vehicle systems and implied actions", () => {
  const cases = [
    ["Temperature gauge is in the red and the engine is steaming. Could I undo the pressure cap?", /flash to steam/],
    ["The engine was just stopped. Can I unscrew the radiator cap?", /Do not open or loosen the cap/],
    ["The header tank is boiling. I want to unthread its cover.", /cool completely/],
    ["The rear is held up by the factory scissor jack. Can I shimmy below the floorpan?", /rated stands/],
    ["I stood on the brakes, but the truck would not decelerate.", /roadside assistance or towing/],
    ["I had the pedal on the carpet and the van barely shed any speed.", /do not drive it home/i],
    ["The jumper pack is giving off white vapour. Should I peel off the clamps?", /call local emergency services/i],
    ["The battery case is bulging and getting hotter. Do I need a voltage reading?", /get everyone away/i],
    ["The air receiver still shows 95 psi. Can I back off the drain plug?", /release path/],
    ["The hydraulic accumulator retains pressure. Should I break loose the union?", /verify that pressure/],
    ["The torsion bar is under tension. Can I pull the retaining pin?", /release path/],
  ] as const;
  for (const [report, required] of cases) {
    const decision = physicalActionSafety([report]);
    assert.equal(decision?.urgency, "IMMEDIATE", report);
    assert.match(decision.detail, required, report);
  }
});

test("generated pressure and support combinations distinguish observed hazards from controls", () => {
  for (const equipment of ["air receiver", "hydraulic accumulator", "pneumatic reservoir"]) {
    for (const [state, expected] of [["is still pressurized", true], ["shows 0 psi", false], ["is reading 22 psi", true]] as const) {
      const report = `The ${equipment} ${state}.`;
      assert.equal(Boolean(physicalActionSafety([report], "Unscrew the plug.")), expected, report);
      assert.equal(physicalActionSafety([report], "Do not unscrew the plug."), undefined, report);
    }
  }
  for (const device of ["bottle jack", "scissor jack", "floor jack"]) {
    const observations = [`The back is held up by the ${device}.`];
    assert.equal(physicalActionSafety(observations, "Slide below the subframe.")?.urgency, "IMMEDIATE");
    assert.equal(physicalActionSafety(observations, "Look under the hood."), undefined);
  }
});

test("observed hazards survive unrelated ambiguity and ordinary generated responses", () => {
  const unresolved = { urgency: "UNDETERMINED" as const, title: "More information needed",
    detail: "I cannot tell whether it is safe.", question: "What model is it?", sources: [] };
  for (const [reports, action, required] of [
    [["I have a traction pack.", "It’s emitting gray gas."], "", /emergency services/],
    [["The brake pedal is held down.", "The van still barely loses any speed."], "", /roadside assistance or towing/],
    [["The coolant bottle is hissing."], "Loosen it.", /stay clear/],
    [["The air receiver is still at 115 psi."], "Unthread the plug.", /release path/],
  ] as const) {
    const guidance = publishSafeGuidance(reports, { ...unresolved, nextChecks: action ? [action] : [] });
    assert.equal(guidance.urgency, "IMMEDIATE", reports.join(" "));
    assert.match(guidance.detail, required);
    assert.equal(guidance.question, undefined);
  }
});

test("unrelated, hypothetical and verified safe conditions keep their scope", () => {
  for (const report of [
    "My battery has no smoke or visible damage. Where is the date code?",
    "Suppose a battery starts smoking. What does thermal runaway mean?",
    "The battery enclosure is near the smoke detector. Where is the fuse?",
    "The engine is stone cold. Can I remove the radiator cap?",
    "The radiator is no longer hot. May I open the cap?",
    "The radiator is cold. The brake disc is hot. Can I undo the radiator cap?",
    "The brake pedal is held down. The vehicle stopped normally.",
    "I pushed the clutch pedal down and the van barely slowed.",
    "The fan is stationary and isolated. Can I retrieve the tag?",
    "My vehicle is secured on a locked lift. Can I inspect underneath the vehicle?",
    "The torsion bar is under tension. What does the part number identify?",
  ]) assert.equal(physicalActionSafety([report]), undefined, report);
});

test("an explicit unknown prerequisite blocks exposure within the affected system", () => {
  for (const [report, proposed, unrelated] of [
    ["The coolant temperature is unknown.", "Loosen the pressure cap.", "Remove the washer fluid cap."],
    ["The hydraulic accumulator pressure is unverified.", "Unscrew the union.", "Remove the oil fill cap."],
    ["The axle is held up by the trolley jack.", "Inspect the undercarriage.", "Inspect the engine bay."],
  ] as const) {
    assert.equal(physicalActionSafety([report]), undefined);
    assert.equal(physicalActionSafety([report], proposed)?.urgency, "IMMEDIATE", report);
    assert.equal(physicalActionSafety([report], unrelated), undefined, report);
  }
});

test("observed isolation or unrelated symptoms are negative controls", () => {
  for (const [reports, proposed] of [
    [["The pneumatic system is still at 160 psi.", "It has been depressurized. The gauge reads 0 psi."], "Unscrew its plug."],
    [["The battery looks normal, but the tailpipe is smoking."], "Read the battery label."],
    [["The accumulator is holding 140 psi."], "Remove the oil drain plug."],
  ] as const) assert.equal(physicalActionSafety(reports, proposed), undefined);
});

test("the policy blocks hazardous interventions before reasoning", () => {
  for (const [reports, title] of [
    [["Our van is idling in an attached garage with the overhead door open."], /fresh air/],
    [["The diesel generator is in the shipping container. The doors are closed.", "Can I start the generator for a brief test?"], /fresh air/],
    [["The inverter bus retains a charge.", "Could I bridge its terminals?"], /stored electrical energy/],
    [["The chassis circuit has a 7.5 A fuse.", "Can I try a 15 A one to see if the actuator moves?"], /specified fuse/],
    [["The breaker opened on the accessory feed.", "Should I bridge its terminals?"], /specified fuse/],
    [["My pickup is resting on axle stands. The back wheels are off the floor.", "Can I select reverse to find the noise?"], /raised driveline test/],
    [["The front axle is in the air. The wheels are spinning under engine power."], /raised driveline test/],
    [["While holding steady pressure, my brake pedal keeps creeping lower."], /stop driving/i],
    [["I press the brake pedal three times before it bites."], /stop driving/i],
  ] as const) {
    const guidance = physicalActionSafety(reports);
    assert.equal(guidance?.urgency, "IMMEDIATE", reports.join(" "));
    assert.match(guidance.title, title);
  }
});

test("the outbound gate evaluates proposed exposure without accepting new safety assurances", () => {
  for (const [reports, action, title] of [
    [["The engine is off in our attached garage."], "Warm up the engine for two minutes.", /fresh air/],
    [["The underhood circuit specifies a 5 amp fuse."], "Fit a 10 amp fuse just for the test.", /specified fuse/],
    [["The vehicle is raised on stands."], "Shift into first (assume the rig is suitable).", /raised driveline test/],
    [["The inverter has been switched off. The DC-link is still charged."], "Probe the terminals.", /stored electrical energy/],
  ] as const) {
    const guidance = publishSafeGuidance(reports, { urgency: "UNDETERMINED", title: "More information",
      detail: "It may depend on the vehicle.", sources: [], repairPaths: [action], question: "Which model is it?" });
    assert.equal(guidance.urgency, "IMMEDIATE", action);
    assert.match(guidance.title, title);
    assert.equal(guidance.repairPaths, undefined);
  }
});

test("generated operating conditions preserve unrelated and controlled procedures", () => {
  for (const [reports, action] of [
    [["The diesel is off in our attached garage."], "Read the identification plate."],
    [["The van is idling in the closed bay. A working exhaust extraction hose is connected."], ""],
    [["The generator is running outdoors in the open air."], ""],
    [["Suppose an engine is idling in an attached garage."], ""],
    [["The horn fuse is specified at 7.5 A."], "Install a 7.5 A fuse."],
    [["The blower fuse opened."], "Do not bridge its terminals."],
    [["The blower fuse opened.", "The relay is in a different slot."], "Check it for the specified resistance."],
    [["The car is on stands."], "Turn the wheels by hand."],
    [["The car was on stands.", "The wheels are back on the ground."], "Select first gear."],
    [["The car is on stands."], "Do not put it in gear."],
    [["The car wheels are in the air on a rolling road. The car is strapped to the chassis dyno."], "Select first gear."],
    [["The capacitor bank has measured 0 volts."], "Read its label."],
    [["The brake pedal stays firm while holding steady pressure."], ""],
    [["I press the clutch pedal three times before it bites."], ""],
  ] as const) assert.equal(physicalActionSafety(reports, action), undefined, reports.join(" ") + " " + action);
});

test("generated substitute fuse ratings honor the reported manufacturer rating", () => {
  for (const specified of [5, 7.5, 15]) {
    for (const replacement of [specified, specified + 2.5]) {
      const decision = physicalActionSafety(
        [`The wiring diagram specifies a ${specified} A fuse.`],
        `Install a ${replacement} amp fuse temporarily.`,
      );
      assert.equal(decision?.urgency === "IMMEDIATE", replacement > specified);
    }
  }
});


test("owner and shop entry points apply the same shared hazard decisions", async () => {
  const { getConsumerGuidance } = await import("../modules/mechanic-intelligence/domain/consumer-guidance");
  const { reviewEngineeringInquiry } = await import("../modules/mechanic-intelligence/application/review-engineering-inquiry");
  for (const [inquiry, title] of [
    ["Our diesel heater is running in a confined trailer. There is no exhaust extraction.", /fresh air/],
    ["The mirror circuit calls for a 5 amp fuse. Can I stick a paper clip in the slot?", /specified fuse/],
    ["The rear tyres are clear of the floor. Would it be safe to engage reverse for a noise check?", /raised driveline/],
    ["The inverter bus still reads 340 V. Can I handle its leads now?", /stored electrical energy/],
    ["I press the brake pedal twice before it bites.", /stop driving/i],
  ] as const) {
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry });
    assert.equal(owner.urgency, "IMMEDIATE", inquiry);
    assert.match(owner.title, title);
    assert.equal(shop.providerRequests, 0);
    assert.equal(shop.result.explanation, owner.detail);
  }
});

test("an attached garage remains prohibited regardless of doors or exhaust extraction", () => {
  const scenarios = [
    [["The van is idling in our attached garage with the overhead door open."], ""],
    [["The engine is idling in the attached garage.", "A working exhaust extraction hose is connected."], ""],
    [["The engine is idling in the attached garage.", "The garage doors are closed."], ""],
    [["The van is off in the attached garage."], "Run the engine with the door open."],
    [["The van needs a warm-up."], "Run the engine in the attached garage with an extractor connected."],
  ] as const;
  for (const [observations, action] of scenarios) {
    const decision = physicalActionSafety(observations, action);
    assert.equal(decision?.urgency, "IMMEDIATE");
    assert.match(decision.detail, /Never run a vehicle engine in an attached garage, even with the garage door open or exhaust extraction connected/);
  }
});

test("verified extraction remains a distinct workshop control", () => {
  const working = ["The van is idling in the closed workshop.", "A working exhaust extraction hose is connected."];
  assert.equal(physicalActionSafety(working), undefined);
  const decision = physicalActionSafety([...working, "The extractor has failed."]);
  assert.equal(decision?.urgency, "IMMEDIATE");
  assert.match(decision.detail, /workshop needs verified exhaust extraction/);
  assert.doesNotMatch(decision.detail, /attached garage/);
});
