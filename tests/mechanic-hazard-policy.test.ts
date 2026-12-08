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
