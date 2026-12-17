// Evaluation-only shared preparation and final evaluator. Run from the frozen
// evaluation checkout with node --conditions=react-server --import tsx <script> <new-receipt>.
const assert = require("node:assert/strict");
const { createHash, randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const [output] = process.argv.slice(2);
assert.ok(output, "Supply a new receipt path");
const environment = require(resolve("tests/e2e/environment.ts")).getE2eEnvironment();
assert.match(new URL(environment.databaseUrl).pathname, /^\/scd_shared_control_[a-z0-9_]+_e2e$/);
Object.assign(process.env, environment.env, {
  GROQ_API_KEY: "", MECHANIC_EXECUTABLE_KNOWLEDGE: "0", MECHANIC_KNOWLEDGE_GRAPH: "0",
  MECHANIC_PROCEDURAL_REUSE: "0",
});

const { prisma } = require(resolve("lib/prisma.ts"));
const { prepareSharedInquiry } = require(resolve("lib/mechanic-assistant/prepare-shared-inquiry.ts"));
const { evaluateMechanicReasoningTrial } = require(resolve("lib/mechanic-assistant/evaluate-provider-trial.ts"));
const {
  registerControlExperiment, publishControlExperiment, registerParallelExperiment, publishParallelExperiment,
} = require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication.ts"));
const { revokeGraphSource } = require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/workflow.ts"));

const evaluationCommit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const serialReason = "VERIFIED_CONTROL_STRATEGY";
const parallelReason = "VERIFIED_PARALLEL_STRATEGY";
const rigs = [
  // Independent switch labels and numerical readings are generated without the publication or verifier.
  { rig: "dual rectifier feeds", location: "bus", reverse: "backfeed", unit: "A", kind: "current",
    readings: [0, (13.1 - 12.5) / 0.2], expected: "Only branch B contributes" },
  { rig: "dual lubrication pumps", location: "outlet", reverse: "reverse flow", unit: "L/min", kind: "flow",
    readings: [1.75 * 4, 0], expected: "Only branch A contributes" },
];
const panel = rigs.map(({ rig, location, reverse, unit, kind, readings, expected }) => ({
  rig, reason: parallelReason, expected, expectedDetail: /steady test.*do not establish why/i,
  expectedStatus: "HYPOTHESIS",
  question: `Two parallel ${rig} feed a common ${location} at steady state with no ${reverse}. Branch A reads ${readings[0].toFixed(2)} ${unit}. Branch B reads ${readings[1].toFixed(2)} ${unit}. Common ${location} reads ${(readings[0] + readings[1]).toFixed(2)} ${unit}. Which branches are contributing ${kind}?`,
}));
panel.push(
  { rig: "pressure regulator feedback", reason: serialReason, expected: "Localize the discrepancy at the reported feedback", expectedStatus: "HYPOTHESIS", expectedDetail: /reported feedback.*cannot establish a repair/i,
    question: "During the same activation of a non-inverting single-path pressure regulator, the command is active. Measured drive was present. Independently measured response was present. Reported feedback was absent. Where does the signal stop?" },
  { rig: "electromechanical latch test fixture", reason: serialReason, expected: "Verify the independent physical response", expectedStatus: "MISSING_EVIDENCE", expectedDetail: /independent physical response.*same activation/i,
    question: "During the same test of an active-high single-path latch test fixture, command was on. Feedback signal was absent. What reading would isolate the discrepancy?" },
  { rig: "parallel total without branch readings", reason: parallelReason, expected: "Verify the contribution at branch A", expectedStatus: "MISSING_EVIDENCE", expectedDetail: /branch A.*distinguishes the remaining explanations/i,
    question: "Two parallel metering pumps feed a common outlet at steady state with no reverse flow. Common outlet measures 12 L/min. What measurement would distinguish the two pumps?" },
  { rig: "invalid reversed-flow premise",
    question: "Two parallel metering pumps feed a common outlet at steady state. Reverse flow is present. Branch A reads 3 L/min. Which branches are contributing flow?" },
);
const inquirySha256 = createHash("sha256").update(JSON.stringify(panel.map(item => ({
  ...item, expectedDetail: item.expectedDetail?.source,
})))).digest("hex");

async function main() {
  const tenant = randomUUID();
  const active = new Set();
  const rows = [];
  const originalFetch = globalThis.fetch;
  let networkAttempts = 0;
  globalThis.fetch = async () => { networkAttempts++; throw Error("Network disabled during shared control qualification"); };
  try {
    await prisma.enterpriseOrganization.create({ data: { id: tenant, name: "Synthetic transfer", slug: tenant, partnerType: "SERVICE_SHOP" } });
    assert.equal(await prisma.mechanicAssertion.count({ where: {
      subject: { in: ["check:single-path-control-investigation", "check:parallel-branch-contribution"] },
      status: "PUBLISHED", source: { active: true },
    } }), 0, "Expected a clean strategy registry");
    async function run(arm, enabled) {
      process.env.MECHANIC_PROCEDURAL_REUSE = enabled ? "1" : "0";
      for (const audience of ["CONSUMER", "SERVICE_SHOP"]) {
        const tenantId = audience === "SERVICE_SHOP" ? tenant : undefined;
        for (const item of panel) {
          let reservationAttempts = 0;
          const trial = await prepareSharedInquiry([item.question], audience, tenantId);
          const result = await evaluateMechanicReasoningTrial(trial, {
            reserve: async () => { reservationAttempts++; throw Error("No provider calls authorized"); },
          }, false, undefined, tenantId);
          const trace = result.trace;
          const reused = [serialReason, parallelReason].includes(trace?.reason);
          const title = result.guidance.title;
          const detail = result.guidance.detail;
          const correct = item.expected === undefined ? null :
            title === item.expected && item.expectedDetail.test(detail) && result.guidance.sources.length > 0;
          rows.push({ arm, audience, rig: item.rig, admitted: Boolean(trial.input?.cognitive), expected: item.expected ?? null, title, detail, sources: result.guidance.sources, correct,
            status: trace?.status ?? null, reason: trace?.reason ?? null, strategyRevision: trace?.skillRevision ?? null,
            adaptiveDecisions: trace?.adaptiveDecisions, providerCalls: result.usage?.providerRequests ?? 0, reservationAttempts });
          assert.equal(reservationAttempts, 0);
          assert.equal(result.usage?.providerRequests ?? 0, 0);
          if (arm !== "published" || item.reason === undefined) assert.equal(reused, false);
        }
      }
    }
    for (const [register, publish, code] of [
      [registerControlExperiment, publishControlExperiment, "public-control-bench-transfer-"],
      [registerParallelExperiment, publishParallelExperiment, "public-parallel-bench-transfer-"],
    ]) {
      const source = await register(code + randomUUID().slice(0, 12), 1);
      active.add(source.id);
      await publish(source.id);
    }
    // Keep registry contents constant for the enabled/disabled comparison.
    await run("disabled", false);
    await run("published", true);
    for (const id of active) {
      await revokeGraphSource(id);
      active.delete(id);
    }
    await run("withdrawn", true);
    assert.equal(networkAttempts, 0);
    // Prove the registry state independently of whether the evaluator fallback
    // retains its lookup diagnostics.
    assert.equal(await prisma.mechanicAssertion.count({ where: {
      subject: { in: ["check:single-path-control-investigation", "check:parallel-branch-contribution"] },
      status: "PUBLISHED", source: { active: true },
    } }), 0);
    const totals = Object.fromEntries(["disabled", "published", "withdrawn"].map(arm => {
      const matched = rows.filter(row => row.arm === arm);
      return [arm, { correct: matched.filter(row => row.correct).length, scored: matched.filter(row => row.correct !== null).length,
        providerCalls: matched.reduce((n, row) => n + row.providerCalls, 0) }];
    }));
    writeFileSync(output, JSON.stringify({
      scope: "Shared evaluator final guidance with public synthetic strategies and provider deliberately disabled. No HTTP authentication or field accuracy claim.",
      evaluationCommit, inquirySha256, networkAttempts, totals, rows,
    }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    console.log(JSON.stringify(totals));
    for (const row of rows.filter(row => row.arm === "withdrawn" && row.correct !== null)) {
      assert.ok(row.adaptiveDecisions?.some(entry =>
        entry.family === "CONTROL" && entry.decision === "NO_PUBLISHED_STRATEGY"),
        `Missing withdrawal decision for ${row.audience} / ${row.rig}`);
    }
    const published = rows.filter(row => row.arm === "published" && row.correct !== null);
    for (const row of published) {
      const item = panel.find(candidate => candidate.rig === row.rig);
      assert.ok(row.correct && row.reason === item.reason && row.status === item.expectedStatus && row.strategyRevision === 1,
        `Published strategy did not verify final guidance for ${row.audience} / ${row.rig}`);
    }
  } finally {
    globalThis.fetch = originalFetch;
    try {
      for (const id of active) await revokeGraphSource(id);
      await prisma.enterpriseOrganization.deleteMany({ where: { id: tenant } });
    } finally {
      await prisma.$disconnect();
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
