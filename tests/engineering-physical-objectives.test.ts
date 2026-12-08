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
