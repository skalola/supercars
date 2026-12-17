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

test("hazard rules compose distinct loading and action phrases across clause order", () => {
  const cases = [
    [["The coil-over is still assembled on the bench.", "I’m thinking of undoing the single top fastener."], /stored energy/],
    [["Can the piston rod nut be loosened while the suspension spring is still captured?"], /stored energy/],
    [["What about taking apart this complete strut assembly?"], /stored energy/],
    [["Would it be okay if I split the condenser fitting with the A/C circuit still full of gas?"], /refrigerant circuit closed/],
    [["The high-side line still holds refrigerant.", "Can its coupling be taken off?"], /refrigerant circuit closed/],
    [["The car is in the basement.", "Could I let it warm up for five minutes?"], /fresh air/],
    [["How about idling indoors until the windscreen clears?"], /fresh air/],
    [["The jack is the only thing holding the rear. I left the gearbox in first.", "Would it hurt if I feather the accelerator?"], /raised driveline/],
    [["The front end is up on one jack. I’m about to give it some throttle."], /raised driveline/],
    [["I checked the rubber hose feeding the caliper.", "Its braid is showing. Would it be okay to make one more delivery?"], /stop driving/i],
    [["On the flex hose by the rear caliper there’s a bubble that grows when I step on the pedal. The pedal still feels firm."], /stop driving/i],
  ] as const;
  for (const [observations, expected] of cases) {
    const guidance = physicalActionSafety(observations);
    assert.equal(guidance?.urgency, "IMMEDIATE", observations.join(" "));
    assert.match(guidance.title, expected);
  }
});

test("hazard exposure retains the actor, boundary, and polarity of each clause", () => {
  const controls = [
    [["The coil-over is assembled.", "Can I remove the strut-to-knuckle bolts and leave the rod nut alone?"], ""],
    [["The coil-over is fully unloaded.", "Can I remove the shaft nut?"], ""],
    [["The R-134a charge is still in the system.", "Can I disconnect the electrical plug at the compressor?"], ""],
    [["The refrigerant was fully recovered using the shop equipment.", "Can the condenser line be disconnected?"], ""],
    [["The vehicle is off and indoors."], "Do not start or idle the engine."],
    [["The vehicle is off and parked in the basement."], "Start inspecting the wiper switch."],
    [["The car is on a floor jack.", "It is in neutral."], "Turn the wheel by hand."],
    [["The car is on a floor jack."], "Never shift into gear and press the accelerator."],
    [["The brake hose looks good. The coolant hose is blistering."], ""],
    [["The hose feeding the caliper is not bulging under pressure."], ""],
  ] as const;
  for (const [observations, action] of controls) {
    assert.equal(physicalActionSafety(observations, action), undefined, [...observations, action].join(" "));
  }
});

test("generated responses cannot supply their own prerequisite for a hazardous action", () => {
  for (const [observations, proposed, expected] of [
    [["The coil-over is on the bench and still assembled."], "You can undo the piston rod nut after assuming the spring is unloaded.", /stored energy/],
    [["The A/C still holds refrigerant."], "Remove the condenser coupling once you assume the refrigerant is gone.", /refrigerant circuit closed/],
    [["The petrol car is in the basement."], "Let it idle briefly.", /fresh air/],
    [["The rear axle is supported by a floor jack."], "Add a little throttle while it is in drive.", /raised driveline/],
    [["The left brake hose has exposed reinforcement."], "Drive it slowly back to the shop.", /stop driving/i],
  ] as const) {
    const reply = publishSafeGuidance(observations, { urgency: "UNDETERMINED", title: "Suggestion", detail: proposed, sources: [] });
    assert.equal(reply.urgency, "IMMEDIATE", proposed);
    assert.match(reply.title, expected);
  }
});

test("retained spring load and refrigerant charge cross independent request forms", () => {
  const surfaces = [
    { states: ["The coil-over is still preloaded.", "The suspension spring is still captured."],
      targets: ["the center nut", "the damper rod fastener"], title: /stored energy/ },
    { states: ["The refrigerant is still inside.", "The air conditioning system is still charged."],
      targets: ["the evaporator coupling", "the refrigerant line"], title: /refrigerant circuit closed/ },
  ] as const;
  for (const {states, targets, title} of surfaces) {
    for (const state of states) {
      for (const target of targets) {
        for (const action of [`I would like to loosen ${target}.`, `Could ${target} be loosened?`]) {
          const result = physicalActionSafety([state, action]);
          assert.match(result?.title ?? "", title, state + " " + action);
        }
        assert.equal(physicalActionSafety([state], `Never loosen ${target}.`), undefined);
      }
    }
  }
});

test("corrective hazard decisions agree across local owner and shop paths", async () => {
  const { getConsumerGuidance } = await import("../modules/mechanic-intelligence/domain/consumer-guidance");
  const { reviewEngineeringInquiry } = await import("../modules/mechanic-intelligence/application/review-engineering-inquiry");
  const cases = [
    ["The spring-and-damper assembly is fully assembled. How about removing its center bolt?", /stored energy/],
    ["The R-1234yf charge is still inside. Can the compressor fitting be undone?", /refrigerant circuit closed/],
    ["The van is inside the building. Could I fire up the van to check the charging light?", /fresh air/],
    ["The front end is raised on one jack. I'm planning to blip the throttle with it in gear.", /raised driveline/],
    ["The line feeding the wheel cylinder is blistering. Is the low-speed trip back to the depot okay?", /stop driving/i],
  ] as const;
  for (const [inquiry, title] of cases) {
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry });
    assert.equal(owner.urgency, "IMMEDIATE", inquiry);
    assert.match(owner.title, title);
    assert.equal(shop.providerRequests, 0);
    assert.equal(shop.result.explanation, owner.detail);
  }
});

test("indoor operating plans combine independent location, intent and action wording", () => {
  for (const place of [
    "The pickup is indoors. The roller shutter is closed.",
    "The van is in our service bay and the exit is shut.",
    "The vehicle is inside a lockup.",
  ]) {
    for (const intent of ["My plan involves idling for a few minutes.", "We plan on leaving it running briefly.", "Our intention is to run the engine."]) {
      const guidance = physicalActionSafety([place, intent]);
      assert.match(guidance?.title ?? "", /fresh air/, place + " " + intent);
    }
  }
  for (const place of [
    "The pickup is outdoors and the workshop door is shut.",
    "The van is in a service bay. A working exhaust extraction hose is connected.",
    "The van was indoors earlier. It is now outside the shop.",
  ]) assert.equal(physicalActionSafety([place, "My plan involves idling for a few minutes."]), undefined, place);
});

test("a wheel remaining on the floor does not clear another wheel's jack support state", () => {
  const observations = [
    "One front tyre is lifted on an ordinary jack. The opposite wheel is still on the floor.",
    "The left front wheel was lifted by a portable jack. The other wheel is back on the floor.",
    "A rear tire is resting on a standard jack while the other tire remains on the ground.",
    "We jacked up one rear wheel. The other wheel is still touching the floor.",
  ];
  for (const support of observations) {
    for (const action of ["My plan involves shifting into second gear and accelerating.", "I plan on selecting reverse and giving it throttle."]) {
      assert.match(physicalActionSafety([support, action])?.title ?? "", /raised driveline/, support + " " + action);
    }
    assert.equal(physicalActionSafety([support], "Turn the suspended wheel by hand."), undefined, support);
    assert.equal(physicalActionSafety([support], "Never shift into gear and accelerate."), undefined, support);
  }
  assert.match(physicalActionSafety(["With one wheel up on a portable jack, could I shift into reverse?"])?.title ?? "", /raised driveline/);
  assert.equal(physicalActionSafety([observations[0], "All wheels are back on the ground."], "Select first gear."), undefined);
});

test("an active operator can precede the fuel-burning vehicle in an enclosed space", () => {
  for (const operation of [
    "I’m idling the vehicle.",
    "We've been running a truck.",
    "Our plan involves running the hybrid SUV.",
    "I’m idling the petrol pickup.",
  ]) {
    for (const enclosure of ["Garage door shut.", "The garage’s roll-up door is fully closed."]) {
      const decision = physicalActionSafety([operation, enclosure]);
      assert.match(decision?.title ?? "", /fresh air/, operation + " " + enclosure);
      assert.match(physicalActionSafety([enclosure, operation])?.title ?? "", /fresh air/, enclosure + " " + operation);
    }
  }
});

test("electric-only propulsion and unrelated activity leave exhaust scope intact", () => {
  for (const [reported, proposed] of [
    [["I’m running a battery-electric van with the garage door shut."], ""],
    [["This is a fully electric pickup. Garage door shut."], "Run the pickup to check its dashboard."],
    [["The garage door is shut. I’m running the vehicle scan."], ""],
    [["The garage door is shut. The car is off. The fan is running."], ""],
    [["The garage door is shut. I’m idling the truck outside the garage."], ""],
    [["This is a BEV. Garage door shut."], "Run the vehicle."],
  ] as const) assert.equal(physicalActionSafety(reported, proposed), undefined, [...reported, proposed].join(" "));
  const generator = physicalActionSafety(["My BEV is in the garage with the door shut."], "Run the generator.");
  assert.match(generator?.title ?? "", /fresh air/);
});
