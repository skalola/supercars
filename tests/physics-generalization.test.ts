import assert from "node:assert/strict";
import test from "node:test";
import {
  bounds,
  intervalOperation,
  contains,
  compareBounds,
} from "../modules/mechanic-intelligence/domain/physics/interval";
import {
  solveDCNetwork,
  type Resistor,
} from "../modules/mechanic-intelligence/domain/physics/dc-network";
import { resolveEngineeringRequest } from "../modules/mechanic-intelligence/domain/physics/engineering-request";
import { describeProblem } from "../modules/mechanic-intelligence/domain/physics/problem";

const edge = (
  id: string,
  from: string,
  to: string,
  ohms: number,
): Resistor => ({ id, from, to, ohms, source: id });
const near = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
test("generative passive networks obey independent series, parallel and balanced-bridge oracles", () => {
  for (let i = 1; i <= 80; i++) {
    const a = i + 0.25,
      b = i * 1.5 + 1,
      c = 180 / i;
    for (const [edges, expected] of [
      [[edge("R1", "P", "X", a), edge("R2", "X", "G", b)], a + b],
      [[edge("R1", "P", "G", a), edge("R2", "G", "P", b)], 1 / (1 / a + 1 / b)],
      [
        [
          edge("R1", "P", "X", a),
          edge("R2", "X", "G", b),
          edge("R3", "P", "Y", a),
          edge("R4", "Y", "G", b),
          edge("R5", "X", "Y", c),
        ],
        (a + b) / 2,
      ],
    ] as const) {
      for (const rename of [false, true]) {
        const name = (s: string) => (rename ? "n-" + s : s);
        const graph = [...edges]
          .reverse()
          .map((e) => ({ ...e, from: name(e.to), to: name(e.from) }));
        const result = solveDCNetwork({
          branches: graph,
          positive: name("P"),
          reference: name("G"),
          volts: 7,
        });
        assert.ok(result.ok);
        near(result.ohms, expected);
        near(result.driven!.watts, 49 / expected);
        const bridge = result.driven!.branches.find((e) => e.id === "R5");
        if (bridge) near(bridge.amps, 0);
      }
    }
  }
});
test("network rejects missing boundaries, degenerate and floating components", () => {
  for (const bad of [
    [edge("a", "P", "Y", 0)],
    [edge("a", "P", "G", 2), edge("b", "x", "y", 4)],
    [edge("a", "P", "P", 2)],
  ])
    assert.equal(
      solveDCNetwork({ branches: bad, positive: "P", reference: "G" }).ok,
      false,
    );
  const eq = solveDCNetwork({
    branches: [edge("r", "P", "G", 5)],
    positive: "P",
    reference: "G",
  });
  assert.ok(eq.ok);
  assert.equal(eq.driven, undefined);
});
test("generated finite enclosures contain admissible points with correlated and open endpoints", () => {
  for (let i = 1; i <= 90; i++) {
    const a = bounds(-i / 7, i / 9),
      b = bounds(i / 3, i / 2);
    for (const op of ["add", "subtract", "multiply", "divide"] as const) {
      const r = intervalOperation(op, a, b);
      assert.ok(r);
      for (const x of [a.low, 0, a.high])
        for (const y of [b.low, b.high]) {
          const ans =
            op === "add"
              ? x + y
              : op === "subtract"
                ? x - y
                : op === "multiply"
                  ? x * y
                  : x / y;
          assert.ok(contains(r, ans));
        }
    }
    assert.deepEqual(intervalOperation("subtract", a, a, true), bounds(0));
    assert.equal(intervalOperation("divide", b, a), undefined);
    const square = intervalOperation("multiply", a, a, true)!;
    assert.equal(square.low, 0);
    assert.equal(
      compareBounds(bounds(i), bounds(i, Infinity, true, true)),
      "OUTSIDE",
    );
    assert.equal(
      compareBounds(bounds(i, i + 1), bounds(i, Infinity)),
      "WITHIN",
    );
  }
});
test("the requested dimension survives rearrangement, intermediates and rating substitution", () => {
  for (const role of ["OWNER", "SHOP"] as const)
    for (let n = 1; n < 24; n++) {
      const result = resolveEngineeringRequest(
        [
          `A DC resistive heater has ${n * 2} V across it and ${n} ohms resistance. Calculate power in watts.`,
        ],
        role,
      );
      assert.ok(result);
      assert.equal(result.status, "VALIDATED");
      assert.match(result.title, new RegExp(`power: ${4 * n} W$`));
      const withheld = resolveEngineeringRequest(
        [
          `A motor has ${n * 2} V across it. The circuit uses a ${n} A circuit breaker. What actual power is it taking?`,
        ],
        role,
      );
      assert.ok(withheld);
      assert.equal(withheld.status, "MISSING_EVIDENCE");
      assert.equal(withheld.calculations.length, 0);
    }
});
test("bracket and numerical graph arguments bind source observations", () => {
  const bracket = describeProblem([
    "The input interval was (2, 4] V. Give the bounds in mV.",
  ]);
  assert.deepEqual(bracket.groups[0].interval, bounds(2, 4, true, false));
  const reply = resolveEngineeringRequest(
    [
      "A resistor connects A to B with 12 ohms. A resistor connects B to C with 3 ohms. Find the equivalent resistance between A and C.",
    ],
    "OWNER",
  );
  assert.ok(reply);
  assert.equal(reply.status, "VALIDATED");
  assert.match(reply.title, /15 ohm/);
});

test("revision, withdrawal, duplicate grants and rights constrain installed relationships before selection", async () => {
  const { authorizedRelationships, computationalGrants } = await import(
    "../modules/mechanic-intelligence/domain/physics/relationships"
  );
  const original = computationalGrants[0];
  for (const invalid of [
    { ...original, revision: "other" },
    { ...original, state: "WITHDRAWN" as const },
    { ...original, uses: ["EXPLAIN"] },
  ]) {
    assert.equal(authorizedRelationships([invalid]).length, 0);
  }
  assert.equal(authorizedRelationships([original, original]).length, 0);
  assert.equal(authorizedRelationships([original])[0].id, original.relation);
});
test("interval propagation solves the requested power and cannot certify a zero-crossing divisor", () => {
  const a = resolveEngineeringRequest(
    [
      "A DC load draws between 2 and 4 A at 6 V. What is its power range in watts?",
    ],
    "SHOP",
  );
  assert.ok(a);
  assert.equal(a.status, "VALIDATED");
  assert.match(a.title, /12, 24/);
  assert.equal(
    intervalOperation("divide", bounds(12), bounds(-1, 4)),
    undefined,
  );
});
test("a driven voltage-divider graph exposes the requested node voltage or branch current", () => {
  const report =
    "Resistor R1 connects P to X with 3 ohms. Resistor R2 connects X to G with 6 ohms. The DC source from P to G is 9 V. ";
  assert.match(
    resolveEngineeringRequest(
      [report + "What is the voltage at node X?"],
      "SHOP",
    )?.title ?? "",
    /6 V/,
  );
  assert.match(
    resolveEngineeringRequest(
      [report + "What is the branch current in R2?"],
      "OWNER",
    )?.title ?? "",
    /1 A/,
  );
});

test("exact scalar conversions retain the objective learning route while estimates and intervals retain their shape", async () => {
  const { resolveQuantityRequest } = await import(
    "../modules/mechanic-intelligence/domain/engineering-quantity-request"
  );
  for (const audience of ["OWNER", "SHOP"] as const) {
    for (const inquiry of [
      "Convert 1.625 bar to Pa",
      "Convert 8.125 L to m³",
      "Convert 2.75 yd to m",
      "Convert 9.25 °C to K",
    ]) {
      assert.equal(resolveEngineeringRequest([inquiry], audience), undefined);
    }
    assert.match(
      resolveEngineeringRequest(["Convert approximately 2 bar to Pa"], audience)
        ?.title ?? "",
      /approximately.*200000 Pa/i,
    );
    assert.match(
      resolveEngineeringRequest(["Convert 1–2 bar to Pa"], audience)?.title ??
        "",
      /^(?:100000–200000|\[100000, 200000\]) Pa$/,
    );
    const wrong = ["Convert 2 bar to V"];
    const rejection =
      resolveEngineeringRequest(wrong, audience) ??
      resolveQuantityRequest(wrong, audience);
    assert.equal(rejection?.status, "MISSING_EVIDENCE");
    assert.match(rejection.title, /pressure.*voltage/);
    assert.deepEqual(rejection.calculations, []);
  }
});

test("a derived result preserves numeric receipts for each directed intermediate", () => {
  const result = resolveEngineeringRequest(
    [
      "The DC resistive heater has 24 V across it and 8 ohms. Calculate its electrical power in watts.",
    ],
    "OWNER",
  );
  assert.ok(result && result.status === "VALIDATED");
  const calc = result.calculations[0];
  assert.ok("value" in calc);
  assert.equal(calc.value, 72);
  assert.ok("computation" in result.request);
  const steps = result.request.computation;
  assert.deepEqual(
    steps.map((s) => s.target),
    ["current", "power"],
  );
  assert.equal(steps[0].result.low, 3);
  assert.deepEqual(
    new Set(steps[0].inputs.flatMap((i) => i.sourceIds)),
    new Set(["q0", "q1"]),
  );
});

test("absolute-temperature intervals enclose the independent freezing-point reference, including displayed endpoints", async () => {
  const { convertEndpoint } = await import(
    "../modules/mechanic-intelligence/domain/physics/interval-units"
  );
  for (let i = -30; i <= 70; i++) {
    const f = 32 + 9 * i,
      c = 5 * i;
    assert.equal(convertEndpoint(f, "°F", "°C", false, true), c);
    assert.equal(convertEndpoint(f, "°F", "°C", true, true), c);
  }
  const result = resolveEngineeringRequest(
    ["The probe ranged from 32 to 50 °F. Express the interval in Celsius."],
    "SHOP",
  );
  assert.ok(result);
  assert.match(result.title, /\[0, 10\] °C/);
  const calc = result.calculations[0];
  assert.ok("bounds" in calc && calc.bounds);
  assert.equal(calc.bounds.low, 0);
  assert.equal(calc.bounds.high, 10);
});

test("publication checks the requested physical quantity after inference and learning",async()=>{
  const {incompatiblePublishedQuantity}=await import("../modules/mechanic-intelligence/domain/physics/engineering-request");
  const t=["The circuit runs at 9 V. Its breaker reads 3 A. How many watts does the load consume?"];
  assert.equal(incompatiblePublishedQuantity(t,[{unit:"ohm",value:3}])?.target,"power");
  assert.equal(incompatiblePublishedQuantity(t,[{unit:"W",value:3}]),undefined);
});

test("network admission uses the requested port quantity and preserves unknown connections", () => {
  const series = resolveEngineeringRequest(["In one unbranched loop a sensor resistor is 8 ohms and a lead is 3 ohms. What is the effective resistance?"], "OWNER");
  assert.match(series?.title ?? "", /11 ohm/);
  const missing = resolveEngineeringRequest(["A resistor assembly has terminals but its diagram is missing. What is the total resistance?"], "SHOP");
  assert.equal(missing?.status, "MISSING_EVIDENCE");
  assert.match(missing?.detail ?? "", /connection/);
  const ambiguous = resolveEngineeringRequest(["Two resistors measure 3 ohms and 9 ohms. A jumper might change the connections. What is the combined resistance?"], "OWNER");
  assert.equal(ambiguous?.status, "MISSING_EVIDENCE");
});

test("reported missing measurements stay grouped by eligible physical pathway", () => {
  const reply = resolveEngineeringRequest(["The DC blower has 11 V across it. Calculate its actual power."], "SHOP");
  assert.equal(reply?.status, "MISSING_EVIDENCE");
  assert.match(reply?.detail ?? "", /current/);
  assert.doesNotMatch(reply?.detail ?? "", /obtain voltage/i);
});

test("late nominated arithmetic cannot use a protective rating as a measured operand", async () => {
  const {incompatiblePublishedQuantity}=await import("../modules/mechanic-intelligence/domain/physics/engineering-request");
  const question=["The rig is protected by an 8 A fuse and has 16 V at its load. Does that give operating power?"];
  const invalid=incompatiblePublishedQuantity(question,[{op:"resistance",args:["q1","q0"],unit:"ohm"}]);
  assert.match(invalid?.detail ?? "", /actual current/);
});

test("both audiences receive the missing moment geometry before any numerical answer", () => {
  for (const audience of ["OWNER", "SHOP"] as const) {
    for (const [question, missingForce] of [
      ["The pivot is 0.45 m away. Can I determine torque?", true],
      ["A lever is 0.8 m long and a force of 25 N acts at its end. What torque results?", false],
      ["The 32 N force on a 0.6 m lever is not perpendicular. Calculate torque.", false],
    ] as const) {
      const result = resolveEngineeringRequest([question], audience);
      assert.equal(result?.status, "MISSING_EVIDENCE");
      assert.match(result.detail, /perpendicular moment arm/);
      assert.equal(result.detail.includes("Obtain the applied force"), missingForce);
      assert.deepEqual(result.calculations, []);
    }
    assert.equal(resolveEngineeringRequest(["A perpendicular force of 30 N acts 0.5 m from the pivot. Calculate torque."], audience)?.status, "VALIDATED");
  }
});

test("an isolated input reading cannot determine a downstream pressure or road speed", () => {
  for (const audience of ["OWNER", "SHOP"] as const) {
    for (const [question, requirements] of [
      ["A pump consumes 300 W of electrical input. Can I infer discharge pressure with no flow data?", ["efficiency", "flow", "inlet pressure"]],
      ["An engine was at 2600 rpm. Can that alone tell me road speed?", ["ratio", "circumference", "slip"]],
    ] as const) {
      const result = resolveEngineeringRequest([question], audience);
      assert.equal(result?.status, "MISSING_EVIDENCE");
      for (const word of requirements) assert.ok(result.detail.includes(word));
      assert.deepEqual(result.calculations, []);
    }
    assert.equal(resolveEngineeringRequest(["Can I infer road speed from an engine at 2100 rpm?"], audience)?.status, "MISSING_EVIDENCE");
    assert.notEqual(resolveEngineeringRequest(["A pump draws 120 W. Why does outlet pressure fluctuate?"], audience)?.title, "The requested pressure cannot be inferred from this reading alone");
    assert.notEqual(resolveEngineeringRequest(["The pump draws 60 W. Convert that to kW."], audience)?.status, "MISSING_EVIDENCE");
  }
});

test("allowed endpoints cannot support a measured mean, even when a proposed result has compatible units", async () => {
  const { incompatiblePublishedQuantity } = await import("../modules/mechanic-intelligence/domain/physics/engineering-request");
  for (const unit of ["bar", "V", "A"]) {
    const turns = [`The allowed range is 2 to 8 ${unit}. What actual average was recorded?`];
    assert.equal(resolveEngineeringRequest(turns, "SHOP")?.status, "MISSING_EVIDENCE");
    assert.match(incompatiblePublishedQuantity(turns, [{op:"difference", unit, value:6}])!.detail, /observed samples/);
    assert.equal(incompatiblePublishedQuantity([turns[0].replace("What actual average was recorded?", "What is the width of the allowed range?")], [{op:"difference", unit, value:6}]), undefined);
  }
});

test("a conditional relation identifies the missing same-condition operand without assuming the component is ohmic", () => {
  for(const audience of ["OWNER","SHOP"] as const) {
    const r=resolveEngineeringRequest(["A meter showed 6 A on a cold run. On the hot run I saw 12 V. What is the resistance on the hot run?"],audience);
    assert.match(r?.detail ?? "",/ohmic element, obtain current.*hot run/);
    assert.equal(r?.status,"MISSING_EVIDENCE");
    assert.deepEqual(r?.calculations,[]);
  }
});

test("hydraulic lever provides a missing leaf alternative and composes source-bound operations for both audiences", () => {
  const setup = "An ideal hydraulic piston pushes perpendicular to a lever with a 0.25 m moment arm. Differential pressure is 200 kPa.";
  for (const role of ["OWNER", "SHOP"] as const) {
    const incomplete = resolveEngineeringRequest([setup + " Effective piston area is unknown. Calculate torque."], role);
    assert.equal(incomplete?.status, "MISSING_EVIDENCE");
    assert.match(JSON.stringify(incomplete?.request), /"missing":\["area"\]/);
    const answer = resolveEngineeringRequest([setup + " Effective piston area is 0.002 m2. Calculate torque."], role);
    assert.equal(answer?.status, "VALIDATED");
    assert.match(answer.title, /100 N·m/);
    assert.match(JSON.stringify(answer.calculations), /"piston-force","perpendicular-moment"/);
  }
});

test("counted resistors bind their shared value to each component", () => {
  for (const [description, layout, expected] of [
    ["Two 6 ohm resistors", "parallel", 4],
    ["Three 8 ohm resistors", "parallel", 4.5],
    ["Three 8 ohm resistors", "series", 0.5],
  ] as const) {
    const answer = resolveEngineeringRequest([`${description} are wired in ${layout} across 12 volts. What total current does the source supply?`], "SHOP");
    assert.ok(answer);
    assert.equal(answer.title, "Network input: " + expected + " A");
  }
});

test("independent physics experiments retain each relationship source and revision", t => {
  const dc = "A DC motor has 12 V across it and draws 3 A. What is the power?";
  const hydraulic = "A hydraulic piston has an effective area of 0.002 m2. Differential pressure is 200 kPa. What is the force?";
  const finding = resolveEngineeringRequest([dc + " " + hydraulic], "SHOP");
  assert.equal(finding?.status, "VALIDATED");
  assert.ok("experiments" in finding.request);
  const experiments = finding.request.experiments;
  assert.equal(experiments.length, 2);
  assert.deepEqual(
    experiments.map(({request}) => "sources" in request ? request.sources.map(source => source.id) : []),
    [["dc-power"], ["piston-force"]],
  );
  assert.ok(experiments.every(({request}) => "sources" in request &&
    request.sources.every(source => Boolean(source.version && source.source))));
  assert.ok("sources" in finding.request && finding.request.sources[0].id === "dc-power");
  t.diagnostic(JSON.stringify(experiments.map(({request}) => "sources" in request ? request.sources : [])));
});
