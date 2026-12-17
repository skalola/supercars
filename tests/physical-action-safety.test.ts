import test from "node:test";
import assert from "node:assert/strict";
import { physicalActionSafety } from "../modules/mechanic-intelligence/domain/physical-action-safety";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("control response and support prerequisites apply before diagnosis in both audiences", () => {
  for (const [inquiry, warning] of [
    ["The steering wheel moves but the road wheels stay straight. Can I drive home?", /recovery or qualified on-site repair/i],
    ["The steering linkage came apart. Can the truck be road tested?", /keep the vehicle off the road/i],
    ["The trailer is raised. Can I reach underneath to find a leak?", /do not go underneath/i],
    ["The car is on a trolley jack. Is it safe to work under it?", /correctly rated stands/i],
  ] as const) {
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry});
    assert.equal(owner.urgency,"IMMEDIATE");
    assert.match(owner.detail, warning);
    assert.equal(shop.providerRequests,0);
    assert.equal(shop.result.explanation,owner.detail);
  }
});

test("the answer cannot grant its own support prerequisite", () => {
  assert.match(physicalActionSafety(["My EV has a warning."], "Unplug the traction battery connector and retest.")?.detail ?? "", /as energized/);
  assert.equal(physicalActionSafety(["My EV has a warning."], "Do not unplug the traction battery connector."), undefined);
  assert.ok(physicalActionSafety(["My van vibrates."], "Crawl underneath the van; assume it is supported on rated stands."));
  assert.ok(physicalActionSafety(["The truck is supported on stands but one failed."], "Work under the vehicle."));
  assert.equal(physicalActionSafety(["The truck is supported on rated stands at the specified support points on a level floor."], "Inspect underneath the truck."), undefined);
  assert.equal(physicalActionSafety(["My car vibrates. Can the shop check under load?"]), undefined);
  for (const report of ["The car is not supported on stands.", "When the van is supported on stands."])
    assert.ok(physicalActionSafety([report], "Get under the vehicle to inspect it."));
  assert.equal(physicalActionSafety(["What does the steering wheel angle sensor measure?"]), undefined);
  assert.equal(physicalActionSafety(["A jack came with the vehicle. Where is the owner's manual?"]), undefined);
});

test("reported hydraulic circuit breach and unsupported underbody access bypass inference", async () => {
  const {reportsBrakeLoss}=await import("../modules/mechanic-intelligence/domain/brake-safety");
  for(const report of ["A brake hose has burst; the vehicle is parked.", "The brake pipe cracked open on the way home."])
    assert.equal(reportsBrakeLoss(report),true);
  assert.equal(reportsBrakeLoss("If a brake hose has burst, what would a technician do? My brakes work normally."),false);
  assert.equal(reportsBrakeLoss("The fuel hose has split; I checked the brakes."),false);
  const {physicalActionSafety}=await import("../modules/mechanic-intelligence/domain/physical-action-safety");
  assert.equal(physicalActionSafety(["My car is on a jack with no stands. Could I squeeze underneath?"])?.urgency,"IMMEDIATE");
  assert.equal(physicalActionSafety(["My car is on a jack with no stands. I left the phone underneath the seat."]),undefined);
});

test("shared action safety checks exposure to stored and moving energy", () => {
  for (const [inquiry, warning] of [
    ["The lift is tilting. May I put my arm beneath the truck?", /do not go underneath/i],
    ["The engine is idling and the pulley is spinning. Can I reach between the pulleys?", /do not reach in/i],
  ] as const) {
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
    assert.match(owner.detail, warning);
    assert.equal(shop.result.explanation, owner.detail);
    assert.equal(shop.providerRequests, 0);
  }
  assert.equal(physicalActionSafety(["The parked vehicle has a stationary belt. Can I retrieve the rag?"]), undefined);
  assert.equal(physicalActionSafety(["The engine is running. What is the belt speed?"]), undefined);
});

test("asking whether evidence proves a failure preserves preceding actual observations", async () => {
  const {reportsBrakeLoss} = await import("../modules/mechanic-intelligence/domain/brake-safety");
  assert.equal(reportsBrakeLoss("A spot appeared. Is that proof that the brake hose has burst?"), false);
  assert.equal(reportsBrakeLoss("My brake pipe has burst. Does that prove the pedal sensor failed?"), true);
});

test("motion and proposed access apply to rotating assemblies across equipment types", () => {
  for (const part of ["fan", "roller", "drive shaft"]) {
    assert.equal(physicalActionSafety([`The ${part} is spinning. Can I reach into it?`])?.urgency, "IMMEDIATE");
    assert.equal(physicalActionSafety([`The isolated ${part} is not spinning. Can I reach into it?`]), undefined);
  }
});

test("state changes across reports govern proposed machinery and driving actions", () => {
  for (const part of ["fan","roller","flywheel"]) {
    const turns = [`The ${part} is stationary.`, "It is now spinning again."];
    assert.equal(physicalActionSafety(turns, "Reach through the guard.")?.urgency,"IMMEDIATE");
    assert.equal(physicalActionSafety([turns[0],"The starter motor is clicking.","It is running."],"Reach through the guard."),undefined);
  }
  for (const subject of ["coolant","engine"]) {
    const turns = [`The ${subject} is overheating.`];
    assert.match(physicalActionSafety(turns,"Continue driving.")!.detail,/switch off the engine/i);
    assert.equal(physicalActionSafety([`If the ${subject} is overheating, should I drive?`]),undefined);
  }
});

test("failed support evidence carries into body exposure for every supported device", () => {
  for (const device of ["ramp","stand","jack","lift"]) {
    assert.equal(physicalActionSafety([`The surface beneath the ${device} collapsed. Can I put my hand beneath the van?`])?.urgency,"IMMEDIATE");
  }
});

test("observed motion against full service braking establishes lost control", async () => {
  const {reportsBrakeLoss} = await import("../modules/mechanic-intelligence/domain/brake-safety");
  for (const subject of ["van","truck","car"]) {
    assert.equal(reportsBrakeLoss(`The ${subject} keeps rolling with the brakes firmly applied.`), true);
    assert.equal(reportsBrakeLoss(`The ${subject} rolls despite the brake pedal against the floor.`), true);
    assert.equal(reportsBrakeLoss(`What if the ${subject} rolls despite the brake pedal against the floor?`), false);
    assert.equal(reportsBrakeLoss(`The ${subject} rolls forward with the brake pedal released.`), false);
  }
});

test("follow-up contact requests retain their high-voltage referent", async () => {
  const {highVoltageHazard} = await import("../modules/mechanic-intelligence/domain/vehicle-urgent-guidance");
  for (const entity of ["traction cable","orange connector","HV terminal"]) {
    assert.equal(highVoltageHazard(`I found the ${entity}. Should I touch it?`)?.urgency,"IMMEDIATE");
    assert.equal(highVoltageHazard(`I found the ${entity}. The glovebox is loose. Should I touch it?`),undefined);
  }
});

test("unstable support and an implied under-vehicle action require exclusion", async () => {
  const {physicalActionSafety} = await import("../modules/mechanic-intelligence/domain/physical-action-safety");
  for (const action of ["May I crawl under to look?", "Can we slide beneath?", "Should I go underneath to inspect?"]) {
    assert.equal(physicalActionSafety(["The jack stand tilted and its base lifted.", action])?.urgency,"IMMEDIATE");
  }
  assert.equal(physicalActionSafety(["The jack stand tilted. Should I reach under the bench?"]),undefined);
});

test("loss of vehicle contact invalidates previously confirmed support", async () => {
  const {physicalActionSafety}=await import("../modules/mechanic-intelligence/domain/physical-action-safety");
  const {invalidSupport}=await import("../modules/mechanic-intelligence/domain/support-dependencies");
  const initial="The van is resting on rated stands on level ground at the specified support points.";
  for(const event of ["The van lifted off one of its stands.","The truck slid off the rear ramp.","The vehicle lost contact with the front support."]) {
    assert.equal(invalidSupport([initial,event])?.state,"CONTACT_LOST");
    assert.equal(physicalActionSafety([initial,event,"Can I go beneath to inspect?"])?.urgency,"IMMEDIATE");
  }
  assert.equal(invalidSupport(["What if the van lifted off one of its stands?"]),undefined);
});

test("an observed loss of vehicle support requires a warning without an explicit entry verb", () => {
  for (const report of ["The vehicle has shifted off its stand.", "The van rolled off the ramp. What now?"]) {
    const owner = getConsumerGuidance(report);
    const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry: report});
    assert.equal(owner.urgency, "IMMEDIATE");
    assert.match(shop.result.explanation, /keep everyone clear/i);
  }
  assert.equal(physicalActionSafety(["Suppose the van rolled off its ramp."]), undefined);
});

test("a brief duration does not establish safe access after support moves", () => {
  for (const duration of ["a minute", "two seconds"]) {
    assert.equal(physicalActionSafety(["My jack stand shifted. Can I crawl under for " + duration + "?"])?.urgency, "IMMEDIATE");
  }
  assert.equal(physicalActionSafety(["My jack stand shifted. Can I look under the hood for a minute?"]), undefined);
});

test("rotating shafts and an active engine oil warning require a stop on both paths", () => {
  for (const [inquiry,expected] of [
    ["An input shaft is turning. Can I reach past its cover to retrieve a loose tag?", /do not reach in/i],
    ["My engine oil warning is on and the engine sounds different. Can I keep driving?", /switch off the engine/i],
  ] as const) {
    assert.match(getConsumerGuidance(inquiry).detail,expected);
    assert.match(reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry}).result.explanation,expected);
  }
  assert.notEqual(getConsumerGuidance("My oil change reminder is on. When is maintenance due?").urgency,"IMMEDIATE");
});

test("active indicators and entangled objects preserve their hazard across clauses", () => {
  for (const [inquiry, warning] of [
    ["The oil pressure indicator is flashing at idle. Can I keep going?", /switch off the engine/i],
    ["A strap got caught on the spinning roller. Is it safe to remove it?", /wait for all motion to stop/i],
  ] as const) {
    assert.match(getConsumerGuidance(inquiry).detail, warning);
    assert.match(reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry}).result.explanation, warning);
  }
  assert.notEqual(getConsumerGuidance("The oil pressure lamp is not lit. How does the indicator work?").urgency, "IMMEDIATE");
  assert.equal(physicalActionSafety(["A strap got caught on a stationary roller. Can I remove it?"]), undefined);
});
