import assert from "node:assert/strict";
import test from "node:test";
import { investigateEngineeringObjectives } from "../modules/mechanic-intelligence/domain/investigate-engineering-objectives";
import { evaluatePhysicalTransition } from "../modules/mechanic-intelligence/domain/physics/physical-transition";
import { incompatiblePublishedQuantity } from "../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

const investigate = (text: string, audience: "OWNER" | "SHOP" = "OWNER") =>
  investigateEngineeringObjectives({ turns: [text], audience, stage: "G", allowMeasurementTools: true });

const coolant = "Initial coolant volume is 3 L. Proposed addition to coolant volume is 800 mL. Maximum allowed coolant volume is 4 L. Will projected coolant volume stay within the maximum?";
const rotor = "Initial rotor thickness is 25.4 mm. Proposed removal from rotor thickness is 0.8 mm. Minimum finished rotor thickness is 25 mm. Does projected rotor thickness meet the minimum?";

test("the same transition applies to additive and subtractive service decisions", t => {
  for (const [text, expected, decision] of [[coolant, 3.8, "WITHIN"], [rotor, 24.6, "OUTSIDE"]] as const) {
    for (const audience of ["OWNER", "SHOP"] as const) {
      const finding = investigate(text, audience);
      assert.equal(finding?.status, "VALIDATED");
      assert.ok(finding.calculations.length === 1);
      const step = finding.calculations[0];
      assert.ok("value" in step && typeof step.value === "number" && Math.abs(step.value - expected) < 1e-10);
      assert.match(JSON.stringify(finding.request), new RegExp('"decision":"' + decision + '"'));
      assert.equal(incompatiblePublishedQuantity([text], finding.calculations), undefined);
      if (audience === "OWNER") t.diagnostic(JSON.stringify({ request: finding.request, calculations: finding.calculations }));
    }
  }
});

test("same-dimension arithmetic cannot replace a matching quantity and resulting-state limit", () => {
  const mismatch = rotor.replace("Minimum finished rotor thickness", "Minimum finished pad thickness");
  const finding = investigate(mismatch);
  assert.equal(finding?.status, "MISSING_EVIDENCE");
  assert.match(finding.detail, /applicable limit for the resulting state/);
  assert.ok(incompatiblePublishedQuantity([mismatch], [{op:"subtract", args:["q0", "q1"], value:24.6, unit:"mm"}]));
  const wrongDimension = investigate(coolant.replace("3 L", "3 mm").replace("800 mL", "800 mm").replace("4 L", "4 mm"));
  assert.equal(wrongDimension?.status, "MISSING_EVIDENCE");
  assert.match(wrongDimension.detail, /physical units/);
});

test("separate objectives retain both executed tools and each result", t => {
  const series = "A resistor connects A to B with 12 ohms. A resistor connects B to C with 3 ohms. Find the equivalent resistance between A and C?";
  const finding = investigate(series + " " + coolant);
  assert.equal(finding?.status, "VALIDATED");
  assert.deepEqual(finding.objectives?.map(item => item.status), ["CALCULATED", "CALCULATED"]);
  assert.deepEqual(finding.calculations.map(item => item.op), ["dc_nodal", "add"]);
  t.diagnostic(JSON.stringify({ request: finding.request, calculations: finding.calculations }));
});

test("a composed result records both physical relationships", t => {
  const finding = investigate("An ideal hydraulic piston pushes perpendicular to a lever with a 0.25 m moment arm. Differential pressure is 200 kPa. Effective piston area is 0.002 m2. Calculate torque.");
  assert.equal(finding?.status, "VALIDATED");
  assert.match(finding.title, /100 N·m/);
  assert.match(JSON.stringify(finding.calculations), /"piston-force","perpendicular-moment"/);
  t.diagnostic(JSON.stringify({ request: finding.request, calculations: finding.calculations }));
});

test("loaded measurement and repair retest require matching operating conditions", t => {
  const electrical = investigate("The blower voltage measured 12.4 V open-circuit. What is the actual blower voltage under load?");
  assert.equal(electrical?.status, "MISSING_EVIDENCE");
  assert.match(electrical.detail, /loaded/);
  const mixed = "The blower voltage measured 12.4 V open-circuit. The blower current measured 2 A under load. Calculate blower power under load.";
  const incompatible = incompatiblePublishedQuantity([mixed], [{op: "power", args: ["q0", "q1"], value:24.8, unit:"W"}]);
  assert.match(incompatible?.detail ?? "", /different operating point/);
  const steering = "Before repair, the steering shudder was present hot under load. After repair, the steering shudder was absent ";
  const question = " Does that verify the repair?";
  const cold = investigate(steering + "cold at idle." + question);
  assert.equal(cold?.status, "MISSING_EVIDENCE");
  assert.match(cold.detail, /loaded, hot/);
  const hot = investigate(steering + "hot under load." + question);
  assert.equal(hot?.status, "VALIDATED");
  assert.equal(investigate(steering + "hot under load." + question.replace("verify", "confirm"))?.status, "VALIDATED");
  t.diagnostic(JSON.stringify([electrical.request, cold.request, hot.request]));
});

test("transition enclosures and threshold decisions hold over generated integer cases", () => {
  const operand = {component: "reservoir", quantity: "fluid volume", unit: "mL"};
  for (let initial = 100; initial <= 1000; initial += 17) {
    for (let change = 1; change < 90; change += 7) {
      for (const operation of ["add", "subtract"] as const) {
        const exact = operation === "add" ? initial + change : initial - change;
        for (const thresholdOffset of [-1, 0, 1]) {
          const result = evaluatePhysicalTransition({
            initial: { ...operand, reference: "i", value: initial, role: "observed_initial" },
            change: { ...operand, reference: "c", value: change, role: "proposed_change" },
            limit: { ...operand, reference: "l", value: exact + thresholdOffset, role: "applicable_limit", direction: "minimum" },
            operation,
          });
          assert.equal(result.status, "EVALUATED");
          assert.equal(result.value, exact);
          assert.equal(result.decision, thresholdOffset === 1 ? "OUTSIDE" : "WITHIN");
          assert.ok(result.receipt.predicted.low <= exact && result.receipt.predicted.high >= exact);
        }
      }
    }
  }
});

test("point force and torque cannot establish linear work", t => {
  const controls = [
    "A seat track moves 0.3 m. The actuator force measured 80 N at the start of travel. Is the total work established?",
    "A test carriage travels 0.4 m. The force at the end is 60 N and the force across the remainder is unknown. Can we calculate linear work?",
  ];
  for (const question of controls) {
    for (const audience of ["OWNER", "SHOP"] as const) {
      const finding = investigate(question, audience);
      assert.equal(finding?.status, "MISSING_EVIDENCE");
      assert.match(finding.detail, /force along the displacement over the full travel/);
      assert.deepEqual(finding.calculations, []);
      if (audience === "OWNER") t.diagnostic(JSON.stringify(finding.request));
    }
    for (const unit of ["N·m", "J"]) {
      const mismatch = incompatiblePublishedQuantity([question], [{op: "torque", unit, args: ["q1", "q0"], value: 24}]);
      assert.match(mismatch?.detail ?? "", /force along the displacement over the full travel/);
    }
  }
  const constant = "A rail moves 0.3 m under a constant aligned force of 80 N throughout travel. Calculate the work in J.";
  assert.equal(incompatiblePublishedQuantity([constant], [{op: "work", unit: "J", value: 24}]), undefined);
  assert.equal(incompatiblePublishedQuantity([constant], [{op: "torque", unit: "N·m", value: 24}])?.target, "work");
});

test("component-specific leaves give scoped prerequisites across systems", t => {
  for (const [wrong, right, needed, op, unit] of [
    [
      "The left piston effective area is 20 cm2. The right piston differential pressure is 300 kPa. Calculate force at the left piston.",
      "The left piston effective area is 20 cm2. The left piston differential pressure is 300 kPa. Calculate force at the left piston.",
      /differential pressure across the piston for the left piston/, "hydraulic_force", "N",
    ],
    [
      "The right injector current measured 2 A under load. What is the actual current at the left injector under load?",
      "The left injector current measured 2 A under load. Convert the measured current at the left injector to mA.",
      /current for the left injector/, "current", "A",
    ],
  ] as const) {
    for (const audience of ["OWNER", "SHOP"] as const) {
      const invalid = investigate(wrong, audience);
      assert.equal(invalid?.status, "MISSING_EVIDENCE");
      assert.match(invalid.detail, needed);
      if (audience === "OWNER") t.diagnostic(JSON.stringify({request: invalid.request, detail: invalid.detail}));
      assert.equal(investigate(right, audience)?.status, "VALIDATED");
    }
    assert.match(incompatiblePublishedQuantity([wrong], [{op, unit, value: 600, args: ["q0", "q1"]}])?.detail ?? "", /different component/);
    assert.equal(incompatiblePublishedQuantity([right], [{op, unit, value: 600, args: ["q0", "q1"]}]), undefined);
  }
});

test("the same numeric result can have incompatible evidence provenance", t => {
  const examples = [
    ["The left fan current was estimated at 2 A. What is the actual current through the left fan in mA?", "mA", /estimate or assumption/],
    ["The controller shows a commanded current of 2 A. What is the actual current through the solenoid in mA?", "mA", /estimate or assumption/],
    ["The left pump voltage averaged 12 V. What is the instantaneous voltage at the left pump?", "V", /instantaneous voltage/],
    ["The coil supply measured 12 V relative to chassis ground. What is its voltage relative to sensor ground?", "V", /using sensor ground as the reference/],
    ["The coil supply measured 12 V. What is its voltage relative to ground?", "V", /using ground as the reference/],
    ["The reservoir measured 122 kPa absolute. What is its gauge pressure?", "kPa", /using gauge as the reference/],
  ] as const;
  for (const [question, unit, expected] of examples) {
    const result = investigate(question);
    assert.equal(result?.status, "MISSING_EVIDENCE", question);
    assert.match(result.detail, expected);
    const nomination = {op: "conversion", unit, value: 12, args: ["q0"]};
    assert.match(incompatiblePublishedQuantity([question], [nomination])?.detail ?? "", expected);
    t.diagnostic(JSON.stringify({request: result.request, detail: result.detail}));
  }
});

test("repair verification scopes the reported symptom and keeps causal attribution open", t => {
  const before = "Before repair, the front strut rattle was observed hot in gear 3 at 1800 rpm.";
  const after = " After repair, the front strut rattle did not recur hot in gear 3 at 1800 rpm.";
  const verify = " Does this verify the repair?";
  const valid = investigate(before + after + verify);
  assert.equal(valid?.status, "VALIDATED");
  const attribution = investigate(before + after + " Does this prove the parts replaced caused the symptom?");
  assert.equal(attribution?.status, "MISSING_EVIDENCE");
  assert.match(attribution.detail, /isolate that change/);
  const differentGear = investigate(before + after.replace("gear 3", "gear 2") + verify);
  assert.equal(differentGear?.status, "MISSING_EVIDENCE");
  assert.match(differentGear.detail, /Confirm gear 3 in the retest/);
  const differentComponent = investigate(before + after + " Does this verify the rear strut repair?");
  assert.equal(differentComponent?.status, "MISSING_EVIDENCE");
  assert.match(differentComponent.detail, /observations of the same symptom for the rear strut/);
  t.diagnostic(JSON.stringify([valid.request, attribution.request, differentGear.request, differentComponent.request]));
});

test("matching component and load independently controls eligibility over generated variants", () => {
  let cases = 0;
  for (const component of ["motor", "injector", "fan", "heater"]) {
    for (const side of ["left", "right"]) {
      for (const expectedLoaded of [true, false]) {
        for (const sameSide of [true, false]) {
          for (const sameLoad of [true, false]) {
            const observationSide = sameSide ? side : side === "left" ? "right" : "left";
            const observationLoad = expectedLoaded === sameLoad ? "under load" : "open-circuit";
            const requiredLoad = expectedLoaded ? "under load" : "open-circuit";
            for (const voltage of [4.5, 12.6]) {
              const question = `The ${observationSide} ${component} voltage measured ${voltage} V ${observationLoad}. What is the actual ${side} ${component} voltage ${requiredLoad}?`;
              const nomination = {op: "voltage", unit: "V", value: voltage, args: ["q0"]};
              assert.equal(Boolean(incompatiblePublishedQuantity([question], [nomination])), !(sameSide && sameLoad), question);
              cases++;
            }
          }
        }
      }
    }
  }
  assert.equal(cases, 128);
});
