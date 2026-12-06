import assert from "node:assert/strict";
import test from "node:test";
import { engineeringCalculation } from "../modules/mechanic-intelligence/domain/engineering-calculation";
import { branchOptions } from "../modules/mechanic-intelligence/domain/diagnostic-branches";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";
import { applyCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";

test("one fixed turn relationship can solve either shaft in either report order", () => {
  const relation = "The crankshaft turns two times per camshaft revolution";
  assert.equal(engineeringCalculation(relation + ". The camshaft spins at 815 rpm. Find the crankshaft speed?")?.title, "1630 rpm");
  assert.equal(engineeringCalculation("The crankshaft runs at 1620 rpm. " + relation + ". Find the camshaft speed?")?.title, "810 rpm");
  for (const report of ["The pinion spins at 815 rpm", "The camshaft might spin at 815 rpm", "The camshaft runs at 815 rpm. Another test is at 200 rpm"]) {
    assert.equal(engineeringCalculation(relation + ". " + report + ". Find the crankshaft speed?"), undefined);
  }
});

test("a compound series request keeps all requested statistics and every tied position", () => {
  const report = "Pressure readings are 10, 16, 16 and 14 psi. ";
  const answer = engineeringCalculation(report + "Which readings tie for highest pressure and what is the mean and spread?");
  assert.match(answer?.title ?? "", /6 psi/);
  assert.match(answer?.detail ?? "", /readings 2 and 3/);
  assert.match(answer?.detail ?? "", /14 psi/);
  const unsupported = report + "Which readings tie for highest voltage and what is the range?";
  assert.equal(engineeringCalculation(unsupported), undefined);
  assert.deepEqual(planChoices([unsupported]).choices, []);
});

test("static pressure loss excludes dynamic pump tests and ties interpretation to the monitored side", () => {
  const inquiry = "Fuel pressure decays after engine shutdown. Which side should the shop isolate?";
  const answer = engineeringCalculation(inquiry);
  assert.match(answer?.detail ?? "", /isolated rail now holds.*supply-side/);
  assert.match(answer?.detail ?? "", /rail still loses pressure.*rail side/);
  assert.ok(!branchOptions([inquiry]).some(b => b.method === "delivery"));
  assert.ok(branchOptions(["Fuel pressure drops while running."]).some(b => b.method === "delivery"));
  assert.equal(applyCognitiveSelection([inquiry], {method:"delivery", calculation:"none", contradiction:"none", passage:"none", facts:[]}, []), null);
});

test("combined steering motion calls for a comparison under the same load", () => {
  const answer = engineeringCalculation("The steering linkage shows play on reversal. How can we isolate the loose joint?");
  assert.match(answer?.detail ?? "", /inner and outer joints separately/);
  assert.ok(answer?.sources.length);
});

test("shutdown reasoning retains its state on a follow-up and rejects unrelated pressure systems", () => {
  const turns = ["Fuel pressure decays after shutdown.", "What can the pump test establish?"];
  assert.ok(!branchOptions(turns).some(b => b.method === "delivery"));
  assert.ok(branchOptions([...turns, "The pressure also drops under load."]).some(b => b.method === "delivery"));
  assert.equal(engineeringCalculation("Fuel pressure is steady. Oil pressure drops after shutdown. Which side should the shop isolate?"), undefined);
});
