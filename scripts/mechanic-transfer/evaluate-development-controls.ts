import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateEngineering } from "../../modules/mechanic-intelligence/domain/engineering-tools";
import { incompatiblePublishedQuantity } from "../../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

type Trace = {
  reason?: string;
  calculations?: { relationships?: string[]; unit?: string; value: number }[];
  adaptiveExecution?: { completion?: string; result: { stage?: string } };
};
type Run = { trace?: Trace; providerRequests: number; promptTokens?: number; completionTokens?: number };
type Reply = { kind: "reply"; audience: string; domain: string; developmentIndex?: number; runs: Run[] };

function pair(before: string, after: string) {
  const files = [before, after].map(file => readFileSync(file, "utf8").trim().split("\n").map(s => JSON.parse(s)));
  for (const file of files) {
    assert.equal(file[0].kind, "start");
    assert.equal(file.at(-1).kind, "end");
  }
  for (const key of ["applicationCommit", "buildId", "questionsSha256", "driverSha256", "features"])
    assert.deepEqual(files[0][0][key], files[1][0][key], key);
  const grouped = files.map(file => file.filter((r): r is Reply => r.kind === "reply"));
  const ids = (rows: typeof grouped[number]) => rows.map(r => r.audience + "/" + (r.developmentIndex ?? r.domain));
  assert.deepEqual(ids(grouped[0]), ids(grouped[1]));
  assert.equal(new Set(ids(grouped[0])).size, grouped[0].length);
  return { assertionChange: files[1][0].publishedAssertions - files[0][0].publishedAssertions, grouped };
}

// Expected values follow independent arithmetic and each underlying public fixture.
const expected = new Map([
  ["A1", { relation: "constant-aligned-force-work", unit: "J", value: 200 * 0.03 }],
  ["A2", { relation: "constant-aligned-force-work", unit: "J", value: 125 * 0.4 }],
  ["A5", { relation: "section-volume-flow", unit: "mL/s", value: 2 * 4e-4 * 1e6 }],
  ["A6", { relation: "section-volume-flow", unit: "mL/s", value: 3 * 2e-4 * 1e6 }],
]);
const strategy = new Map([[0, "response"], [1, "feedback"], [3, "none"], [5, "drive"]]);

const [knowledgeOff, knowledgeOn, adaptiveOff, adaptiveOn] = process.argv.slice(2);
const knowledge = pair(knowledgeOff, knowledgeOn);
const adaptive = pair(adaptiveOff, adaptiveOn);
function summarize(rows: typeof knowledge.grouped[number], mode: "knowledge" | "adaptive") {
  return Object.fromEntries(["OWNER", "SHOP"].map(audience => {
    const items = rows.filter(r => r.audience === audience && (mode === "knowledge" ? expected.has(r.domain) :
      strategy.has(r.developmentIndex ?? Number(r.domain.slice(1)) - 1)));
    const runs = items.flatMap(r => r.runs);
    assert.equal(items.length, 4);
    const verified = items.filter(r => {
      const traces = r.runs.flatMap(run => run.trace ? [run.trace] : []);
      const expectation = expected.get(r.domain)!;
      return mode === "knowledge"
        ? traces.some(t => t.calculations?.some(c => c.relationships?.includes(expectation.relation) && c.unit === expectation.unit && Math.abs(c.value - expectation.value) < 1e-8))
        : traces.some(t => t.reason === "VERIFIED_CONTROL_STRATEGY" && t.adaptiveExecution?.completion === "MODEL_RESULT" &&
          t.adaptiveExecution.result.stage === strategy.get(r.developmentIndex ?? Number(r.domain.slice(1)) - 1));
    }).length;
    return [audience, { verified, total: items.length,
      calls: runs.reduce((sum, r) => sum + r.providerRequests, 0),
      tokens: runs.reduce((sum, r) => sum + (r.promptTokens ?? 0) + (r.completionTokens ?? 0), 0) }];
  }));
}

const engineering = { cases: 0, calculatorFindings: 0, acceptedMatching: 0, rejectedWrongObjective: 0 };
for (const current of [2, 4, 5, 9]) for (const voltage of [6, 12, 18, 24]) {
  engineering.cases++;
  const power = calculateEngineering("power", [{value: voltage, unit: "V"}, {value: current, unit: "A"}]);
  if (power.ok && power.value === voltage * current && power.unit === "W") engineering.calculatorFindings++;
  const evidence = "The load has " + voltage + " V across it while drawing " + current + " A. ";
  if (!incompatiblePublishedQuantity([evidence + "Calculate the electrical power."], [power])) engineering.acceptedMatching++;
  if (incompatiblePublishedQuantity([evidence + "Calculate the equivalent resistance."], [power]))
    engineering.rejectedWrongObjective++;
}
assert.equal(engineering.calculatorFindings, engineering.cases);
assert.equal(engineering.acceptedMatching, engineering.cases);
assert.equal(engineering.rejectedWrongObjective, engineering.cases);
console.log(JSON.stringify({
  engineering,
  knowledge: { assertionChange: knowledge.assertionChange, withdrawn: summarize(knowledge.grouped[0], "knowledge"), published: summarize(knowledge.grouped[1], "knowledge") },
  adaptive: { assertionChange: adaptive.assertionChange, withdrawn: summarize(adaptive.grouped[0], "adaptive"), published: summarize(adaptive.grouped[1], "adaptive") },
}, null, 2));
