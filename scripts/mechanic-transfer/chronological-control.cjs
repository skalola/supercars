// From the frozen evaluation checkout, run with
// node --conditions=react-server --import tsx /path/to/chronological-control.cjs /new/receipt.json
// E2E_DATABASE_URL must name a migrated disposable scd_chronological_control_*_e2e database.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash, randomUUID } = require("node:crypto");
const { writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const [output] = process.argv.slice(2);
assert.ok(output, "Supply a new receipt path");
const { getE2eEnvironment } = require(resolve("tests/e2e/environment.ts"));
const environment = getE2eEnvironment();
assert.match(new URL(environment.databaseUrl).pathname, /^\/scd_chronological_control_[a-z0-9_]+_e2e$/);
Object.assign(process.env, environment.env);

const { prisma } = require(resolve("lib/prisma.ts"));
const {
  registerControlExperiment, publishControlExperiment, investigateWithPublishedControl,
} = require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication.ts"));
const { revokeGraphSource } = require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/workflow.ts"));

const audiences = ["OWNER", "SHOP"];
const measurementOrder = ["drive", "response", "feedback"];
const faults = [...measurementOrder, "none"];

// The injected break switch supplies the ground-truth label. The two rigs
// synthesize independent numerical readings before thresholding to signals.
const rigs = {
  "electromagnetic-relay"(fault, supply) {
    const voltage = fault === "drive" ? 0 : supply;
    const force = fault === "response" ? 0 : 450 * (voltage / 80) ** 2;
    const contact = force > 2 && fault !== "feedback" ? 5 : 0;
    return { quantities: { voltage, force, contact }, signals: { drive: voltage > 8, response: force > 2, feedback: contact > 3 } };
  },
  "hydraulic-cylinder"(fault, supply) {
    const pressure = fault === "drive" ? 0 : supply * 33_000;
    const travel = fault === "response" ? 0 : Math.max(0, pressure * 0.002 - 200) / 30_000;
    const sensor = fault === "feedback" ? 0 : travel * 150;
    return { quantities: { pressure, travel, sensor }, signals: { drive: pressure > 200_000, response: travel > 0.01, feedback: sensor > 1 } };
  },
};
const cases = Object.entries(rigs).flatMap(([rig, simulate]) =>
  [11, 12, 14].flatMap(supply => faults.map(expected => ({ rig, supply, expected, ...simulate(expected, supply) }))));
const caseDigest = createHash("sha256").update(JSON.stringify(cases)).digest("hex");
const evaluationCommit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();

function frozen(signals, stopEarly) {
  const measured = [];
  for (const stage of measurementOrder) {
    measured.push(stage);
    if (stopEarly && !signals[stage]) break;
  }
  return { stage: measured.find(stage => !signals[stage]) ?? "none", measurements: measured };
}

async function execute(audience, item, expectedRevision) {
  const signals = {};
  const measurements = [];
  while (true) {
    const result = await investigateWithPublishedControl(signals, audience);
    assert.equal(result?.revision, expectedRevision);
    if (result.result.status === "HYPOTHESIS") {
      assert.equal(result.result.stage, item.expected);
      assert.equal(result.execution.completion, "MODEL_RESULT");
      return { stage: result.result.stage, measurements, revision: result.revision, strategy: result.id };
    }
    assert.equal(result.result.status, "MISSING_EVIDENCE");
    const stage = result.result.stage;
    assert.ok(!Object.hasOwn(signals, stage) && Object.hasOwn(item.signals, stage));
    signals[stage] = item.signals[stage];
    measurements.push(stage);
  }
}

async function main() {
  const rows = [];
  const controls = [];
  const active = new Set();
  const code = "public-control-bench-chronological-" + randomUUID().slice(0, 12);
  try {
    assert.equal(await prisma.mechanicAssertion.count({
      where: { subject: "check:single-path-control-investigation", status: "PUBLISHED", source: { active: true } },
    }), 0, "Use a disposable database without an active serial strategy");
    for (const audience of audiences) for (const item of cases) {
      assert.equal(await investigateWithPublishedControl(item.signals, audience), undefined);
      const fullSweep = frozen(item.signals, false);
      const earlyStop = frozen(item.signals, true);
      assert.equal(fullSweep.stage, item.expected);
      assert.equal(earlyStop.stage, item.expected);
      rows.push({ audience, ...item, frozen: { fullSweep, earlyStop } });
    }
    const original = await registerControlExperiment(code, 1);
    active.add(original.id);
    const published = await publishControlExperiment(original.id);
    for (const row of rows) row.published = await execute(row.audience, row, 1);
    for (const row of rows) assert.equal(row.published.strategy, published.id);

    const replacement = await registerControlExperiment(code, 2);
    active.add(replacement.id);
    const revised = await publishControlExperiment(replacement.id);
    for (const audience of audiences) {
      const result = await execute(audience, cases[1], 2);
      assert.equal(result.strategy, revised.id);
      controls.push({ audience, stage: "revised", ...result });
      const conflict = await investigateWithPublishedControl({ drive: false, feedback: true }, audience);
      assert.equal(conflict?.result.status, "CONFLICT");
      controls.push({ audience, stage: "contradictory", status: conflict.result.status });
    }
    await revokeGraphSource(replacement.id);
    active.delete(replacement.id);
    for (const audience of audiences) {
      const decisions = [];
      assert.equal(await investigateWithPublishedControl(cases[1].signals, audience, undefined,
        decision => decisions.push(decision)), undefined);
      assert.deepEqual(decisions, ["NO_PUBLISHED_STRATEGY"]);
      controls.push({ audience, stage: "withdrawn", decision: decisions[0] });
    }
    await publishControlExperiment(original.id, "ROLLBACK");
    for (const audience of audiences) {
      const result = await execute(audience, cases.at(-2), 1);
      assert.equal(result.strategy, published.id);
      controls.push({ audience, stage: "rollback", ...result });
    }

    const totals = {
      distinctRigCases: cases.length,
      audienceCasePairs: rows.length,
      correctFrozen: rows.length,
      correctPublished: rows.length,
      fullSweepMeasurements: rows.reduce((n, row) => n + row.frozen.fullSweep.measurements.length, 0),
      earlyStopMeasurements: rows.reduce((n, row) => n + row.frozen.earlyStop.measurements.length, 0),
      publishedMeasurements: rows.reduce((n, row) => n + row.published.measurements.length, 0),
      lifecycleChecks: controls.length,
    };
    const receipt = JSON.stringify({
      scope: "Synthetic rig and isolated PostgreSQL evaluation. The frozen comparators are fixed measurement policies.",
      evaluationCommit, caseDigest, providerCalls: 0, sequence: ["frozen", "published", "revised", "withdrawn", "rollback"],
      totals, rows, controls,
    }, null, 2) + "\n";
    writeFileSync(resolve(output), receipt, { flag: "wx", mode: 0o600 });
    console.log(JSON.stringify({ totals, receiptSha256: createHash("sha256").update(receipt).digest("hex") }));
  } finally {
    try {
      for (const id of active) await revokeGraphSource(id);
    } finally {
      await prisma.$disconnect();
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
