import assert from "node:assert/strict";
import test from "node:test";
import {planChoices} from "../modules/mechanic-intelligence/domain/engineering-plan-options";

test("the same resistance measurements offer different calculations according to the verified connection", () => {
  for (const audience of ["OWNER","SHOP"] as const) {
    const options = (setup: string) => [...new Set(planChoices([
      setup + " I measured 12 ohm and 18 ohm. What is the equivalent resistance?"
    ], audience).choices.map(choice => choice.split(" ")[0]).filter(id => ["series","parallel"].includes(id)))];
    assert.deepEqual(options("Both resistors are in series."), ["series"]);
    assert.deepEqual(options("Each resistor is wired across the same two nodes."), ["parallel"]);
    assert.deepEqual(options("The resistors might be in parallel."), []);
    assert.deepEqual(options("The resistors are not in series."), []);
    assert.deepEqual(options("Are they in parallel?"), []);
    assert.deepEqual(options("The connection has not been established."), []);
    assert.deepEqual(options("The first pair is in series. Another pair is in parallel."), []);
  }
});
