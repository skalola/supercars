// Rebuild only from authored public lab inquiries. No user history, provider or database.
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolveEngineeringRequest } from "../../modules/mechanic-intelligence/domain/physics/engineering-request";
import { publishedStrategies, type EngineeringStrategy } from "../../modules/mechanic-intelligence/domain/physics/strategy-memory";

const fixture = (pressure: number, area: number | null, arm: number) =>
  `An ideal hydraulic piston pushes perpendicular to a lever with a ${arm} m moment arm. Differential pressure is ${pressure} kPa. Effective piston area is ${area === null ? "unknown" : area + " m2"}. Calculate torque.`;
const run = (question: string, strategies: EngineeringStrategy[], audience: "OWNER" | "SHOP" = "OWNER") =>
  resolveEngineeringRequest([question], audience, "G", strategies);
const experience: { inquiryDigest: string; expectedSI: number; observationIds: string[] }[] = [];
function observe(question: string, expected: number) {
  const answer = run(question, []);
  assert.ok(answer && "computation" in answer.request && answer.request.computation);
  assert.equal(answer.request.classification, "UNIQUELY_SOLVABLE");
  const [calculation] = answer.calculations;
  assert.ok(calculation && "value" in calculation);
  assert.equal(calculation.value, expected);
  experience.push({inquiryDigest:createHash("sha256").update(question).digest("hex"), expectedSI:expected,
    observationIds:[...new Set(answer.request.computation.flatMap(op => op.inputs.flatMap(input => input.sourceIds)))]});
  return {...answer.request.strategyShape, steps:answer.request.computation.map(({relation,target}) => ({relation,target}))};
}
const candidate: EngineeringStrategy = observe(fixture(320,0.004,0.25),320);
assert.deepEqual(candidate, observe(fixture(125,0.008,0.5),500));
const incomplete = run(fixture(320,null,0.25),[]);
assert.equal(incomplete?.status,"MISSING_EVIDENCE");
assert.ok(incomplete && "unresolvedDependency" in incomplete.request);
const dependency = incomplete.request.unresolvedDependency;
assert.ok(dependency && "alternatives" in dependency);
const route = dependency.alternatives.find(r => r.chain.join("/") === candidate.steps.map(s=>s.relation).reverse().join("/"));
assert.equal(route?.missing.length,1);
candidate.verifiedMissing = route.missing;
const holdout = "A frictionless hydraulic ram drives a perpendicular lever. Its effective piston area is 60 cm2. The differential pressure is 0.75 bar. The moment arm is 40 cm. What is the torque?";
for (const role of ["OWNER","SHOP"] as const) {
  for (const strategies of [[],[candidate]]) {
    const started = performance.now();
    const answer = run(holdout,strategies,role);
    assert.ok(answer && "computation" in answer.request && answer.request.computation);
    const [calculation] = answer.calculations;
    assert.ok(calculation && "value" in calculation);
    assert.equal(calculation.value,180);
    assert.equal(answer.request.reusedStrategy,strategies.length > 0);
    console.log({role,reuse:answer.request.reusedStrategy,ms:performance.now()-started,providerCalls:0,costUSD:0});
    const missing = run(fixture(65,null,0.8),strategies,role);
    assert.ok(missing && "unresolvedDependency" in missing.request);
    const dep = missing.request.unresolvedDependency;
    assert.ok(dep && "alternatives" in dep);
    assert.equal(dep.alternatives[0].learned,strategies.length > 0);
    assert.deepEqual(missing.calculations,[]);
    for (const negative of [holdout.replace("perpendicular","pivoted").replace("moment arm","pivot distance"), holdout + " Is it safe to drive home?"]) {
      const result = run(negative,strategies,role);
      assert.ok(!result || result.status !== "VALIDATED");
    }
  }
}
for (const invalid of [{...candidate,revisions:[]}, {...candidate,steps:candidate.steps.slice().reverse()}]) {
  const result = run(holdout,[invalid]);
  assert.ok(result && "reusedStrategy" in result.request);
  assert.equal(result.request.reusedStrategy,false);
  const [calculation] = result.calculations;
  assert.ok(calculation && "value" in calculation);
  assert.equal(calculation.value,180);
}
if (process.argv.includes("--publish")) {
  writeFileSync("examples/mechanic-training/ase-model-based/acceleration/sprint-8-strategy-experience.json", JSON.stringify({scope:"PUBLIC_SYNTHETIC_LAB", experience},null,2)+"\n");
  writeFileSync("modules/mechanic-intelligence/domain/physics/published-strategies.json",JSON.stringify([...publishedStrategies.filter(s => !(s.target === candidate.target && JSON.stringify(s.inputs) === JSON.stringify(candidate.inputs) && JSON.stringify(s.revisions) === JSON.stringify(candidate.revisions))), candidate],null,2)+"\n");
}

// Reverse the direction of both registered relationships with procedural reuse disabled.
// Independent expectation in Pa is torque / (perpendicular arm × piston area).
for (const role of ["OWNER", "SHOP"] as const) {
  for (const [torque, arm, areaCm2] of [[36, 0.2, 4], [54, 0.3, 6]]) {
    const inquiry = "An ideal hydraulic piston acts perpendicular to a lever. The measured torque is " + torque +
      " N·m. Effective piston area is " + areaCm2 + " cm2. The moment arm is " + arm +
      " m. What differential pressure in kPa acts on the piston?";
    const answer = run(inquiry, [], role);
    assert.ok(answer && "computation" in answer.request && answer.request.computation);
    const steps = answer.request.computation;
    assert.deepEqual(steps.map(s => [s.relation, s.target]), [["perpendicular-moment", "force"], ["piston-force", "pressure"]]);
    const expectedPa = torque / (arm * areaCm2 / 10_000);
    assert.ok(Math.abs(steps[1].result.low - expectedPa) <= 1e-9 * expectedPa);
    assert.equal(steps[1].result.low, steps[1].result.high);
    assert.equal(answer.request.reusedStrategy, false);
    console.log({ role, expectedPa, steps, providerCalls: 0 });
  }
}
