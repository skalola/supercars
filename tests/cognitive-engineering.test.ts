import assert from "node:assert/strict";
import test from "node:test";
import { calculateEngineering } from "../modules/mechanic-intelligence/domain/engineering-tools";
import { engineeringObservations } from "../modules/mechanic-intelligence/domain/engineering-perception";
import {
  applyCognitiveSelection,
  prepareCognitiveSelection,
} from "../modules/mechanic-intelligence/domain/cognitive-investigation";

const base = { method: "none", contradiction: "none", passage: "none", facts: [] };
const apply = (turns: string[], calculation: string) =>
  applyCognitiveSelection(turns, { ...base, calculation }, []);
test("reported measurement offsets survive redaction boundaries, signed values and mixed units", () => {
  const turns = ["A test at −2 °C.", "Input at 1,200 RPM."];
  for (const q of engineeringObservations(turns)) assert.equal(turns[q.turn].slice(q.start, q.end), q.quote);
  assert.deepEqual(
    engineeringObservations(turns).map((q) => [q.value, q.unit]),
    [
      [-2, "°C"],
      [1200, "rpm"],
    ],
  );
  assert.equal(
    calculateEngineering("difference", [
      { value: 68, unit: "°F" },
      { value: 20, unit: "°C" },
    ]).value,
    0,
  );
  assert.equal(
    calculateEngineering("power", [
      { value: 20, unit: "Pa" },
      { value: 2, unit: "A" },
    ]).ok,
    false,
  );
  assert.equal(
    calculateEngineering("current", [
      { value: 12, unit: "V" },
      { value: 0, unit: "ohm" },
    ]).ok,
    false,
  );
});
test("shared planner accepts explicit unit conversion and range only with supplied bounds", () => {
  const conversion = ["Convert 2 bar to kPa."];
  assert.equal(apply(conversion, "convert q0 kPa")?.calculations[0].value, 200);
  assert.equal(apply(conversion, "convert q0 psi"), null);
  assert.match(
    apply(["Pressure measures 210 kPa. The supplied range is 250 kPa to 300 kPa."], "range q0 q1 q2")?.finding ??
      "",
    /below the supplied range/,
  );
  assert.equal(apply(["Pressure measures 210 kPa. Yesterday it measured 260 kPa."], "compare q0 q1"), null);
});
test("conflicting reports suspend arithmetic and unsupported citations fail closed", () => {
  const t = ["I measured 4 V. I may have referenced the wrong point. It now reads 2 V."];
  const conflict = applyCognitiveSelection(
    t,
    { ...base, calculation: "difference q0 q1", contradiction: "s1" },
    [],
  );
  assert.equal(conflict?.conflict, true);
  assert.equal(conflict.calculations.length, 0);
  assert.equal(applyCognitiveSelection(t, { ...base, calculation: "difference q0 q1", passage: "e9" }, []), null);
  assert.equal(apply(t, "difference q0 q7"), null);
});
test("loaded-path composition requires a common reference and an energized load", () => {
  const t = [
    "The motor is energized. Relative to the battery negative post, the battery reads 13 V, feed reads 12 V and return reads 2 V.",
  ];
  for (const audience of ["OWNER", "SHOP"] as const)
    assert.match(JSON.stringify(prepareCognitiveSelection(t, [], audience).schema), /loaded_path q0 q1 q2/);
  assert.match(apply(t, "difference q1 q2")?.finding ?? "", /10 V.*1 V.*2 V.*Return/);
  assert.equal(
    apply(["The battery reads 13 V, feed reads 12 V and return reads 2 V."], "loaded_path q0 q1 q2"),
    null,
  );
});

test("a shop can connect a published possible cause to its own published check", () => {
  const cause = { predicate: "CAN_CAUSE", subject: "failure:voltage-loss", object: "symptom:intermittent-motor" };
  const check = { predicate: "CHECKED_BY", subject: "failure:voltage-loss", object: "check:terminal-comparison" };
  const passages = [
    {
      text: "Wiring loss can disrupt motor operation.",
      relation: cause,
      source: { label: "Fixture", href: "https://example.org" },
    },
    {
      text: "Compare the terminal potentials under the same load.",
      relation: check,
      source: { label: "Fixture", href: "https://example.org" },
    },
  ];
  const turns = ["The accessory motor sometimes stops when warm. What would help distinguish the cause?"];
  const plan = { ...base, calculation: "none", passage: "e0", link: "e0+e1" };
  assert.equal(applyCognitiveSelection(turns, plan, passages, "SHOP")?.check, passages[1].text);
  assert.equal(applyCognitiveSelection(turns, plan, passages, "OWNER"), null);
  assert.equal(
    applyCognitiveSelection(
      turns,
      plan,
      [passages[0], { ...passages[1], relation: { ...check, subject: "failure:other" } }],
      "SHOP",
    ),
    null,
  );
});

test("independent command and feedback observations can support a conditional pathway without an OEM limit", () => {
  const turns = [
    "The actuator moves with the command but the position feedback remains fixed. How can I distinguish the cause?",
  ];
  const plan = { ...base, calculation: "none", method: "command_feedback", prediction: "response_present" };
  const accepted = applyCognitiveSelection(turns, plan, [], "SHOP");
  assert.equal(accepted?.conflict, false);
  assert.match(accepted?.prediction?.text ?? "", /feedback or measurement path/);
  assert.equal(applyCognitiveSelection(turns, { ...plan, contradiction: "s0" }, [], "SHOP"), null);
});
test("explicitly corrected reports cannot supply stale operands", () => {
  const turns = ["The current reads 5 A.", "Correction: I misread the current. It was 4 A with 8 V across it."];
  assert.equal(apply(turns, "power q2 q0"), null);
  assert.equal(apply(turns, "power q2 q1")?.calculations[0].value, 32);
});

test("Math.js executes only allowlisted units and supports mixed customary and SI inputs", () => {
  assert.equal(
    calculateEngineering(
      "torque",
      [
        { value: 10, unit: "lbf" },
        { value: 1, unit: "ft" },
      ],
      "lbf·ft",
    ).value,
    10,
  );
  assert.equal(
    calculateEngineering("hydraulic_force", [
      { value: 2, unit: "bar" },
      { value: 10, unit: "cm²" },
    ]).value,
    200,
  );
  assert.equal(calculateEngineering("convert", [{ value: 1, unit: "lbf / ft" }], "Pa").ok, false);
  assert.equal(calculateEngineering("evaluate", [{ value: 1, unit: "m" }]).ok, false);
});

test("a reported physical response narrows the next check even when the model suggests the opposite branch", () => {
  const turns = ["The lever visibly follows the command, but the feedback signal stays fixed."];
  const result = applyCognitiveSelection(
    turns,
    { ...base, calculation: "none", method: "command_feedback", prediction: "response_absent" },
    [],
    "SHOP",
  );
  assert.match(result?.finding ?? "", /observed physical movement/);
  assert.equal(result?.prediction?.id, "response_present");
  assert.match(result?.check ?? "", /sensor/);
});
