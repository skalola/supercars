import assert from "node:assert/strict";
import test from "node:test";
import { compositeToolCatalog } from "../modules/mechanic-intelligence/domain/engineering-composite-tools";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";
import { executeCognitivePlan } from "../modules/mechanic-intelligence/domain/engineering-plan";

test("a numerical plan cannot use a switch command, denied condition or hypothetical reference as measured loading", () => {
  const leads = "Relative to battery negative, battery reads 14 V, feed reads 13 V and return reads 1 V.";
  const valid = "The pump is energized.";
  for (const audience of ["OWNER", "SHOP"] as const) {
    const options = (condition: string, reference = leads) => planChoices([condition + " " + reference], audience).choices;
    assert.ok(options(valid).includes("loaded_path q0 q1 q2"));
    for (const condition of ["The pump is not energized.", "If the pump is energized?", "The pump was commanded to be turned on.", "The ignition was switched on.", "The engine was running."]) {
      assert.ok(!options(condition).includes("loaded_path q0 q1 q2"));
    }
    assert.ok(!options(valid, leads.replace("Relative to", "Not referenced to")).includes("loaded_path q0 q1 q2"));
  }
});

test("range discovery rejects reversed bounds after converting the units", () => {
  const plan = (range: string) => planChoices(["Pressure measures 240 kPa. The supplied range is " + range + "."]).choices;
  assert.ok(plan("2 bar to 300 kPa").includes("range q0 q1 q2"));
  assert.ok(!plan("4 bar to 300 kPa").includes("range q0 q1 q2"));
});

test("a submitted comparison cannot ignore extra operands or borrow bounds from separate cited ranges", () => {
  const turns = ["Pressure reads 240 kPa. The minimum is 210 kPa. Another limit is 300 kPa."];
  const facts = [{ kind: "specification", turn: 0, quote: "The minimum is 210 kPa." }];
  const submit = (op: string, args: string[], evidence = facts) => executeCognitivePlan(turns,
    { facts: evidence, method: "none", evidence: [], steps: [{ op, args }] }, []);
  assert.equal(submit("min_limit", ["q0", "q1"])?.calculations[0].value, 30);
  assert.equal(submit("min_limit", ["q0", "q1", "q2"]), null);
  assert.equal(submit("range", ["q0", "q1", "q2"], [
    { kind: "range", turn: 0, quote: "The minimum is 210 kPa." },
    { kind: "range", turn: 0, quote: "Another limit is 300 kPa." },
  ]), null);
  assert.equal(new Set(compositeToolCatalog.map(t => t.id)).size, 5);
});
