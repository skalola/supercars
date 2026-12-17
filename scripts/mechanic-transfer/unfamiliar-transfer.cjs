// Evaluation-only. Run from frozen evaluation source with Node's react-server
// condition and tsx. Supply a new receipt path and an isolated migrated
// E2E_DATABASE_URL whose database is scd_unfamiliar_transfer_*_e2e.
const assert = require("node:assert/strict");
const { createHash, randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const [output] = process.argv.slice(2);
assert.ok(output, "Supply a new output path");
const env = require(resolve("tests/e2e/environment.ts")).getE2eEnvironment();
assert.match(new URL(env.databaseUrl).pathname, /^\/scd_unfamiliar_transfer_[a-z0-9_]+_e2e$/);
Object.assign(process.env, env.env, {
  GROQ_API_KEY: "", MECHANIC_EXECUTABLE_KNOWLEDGE: "0", MECHANIC_KNOWLEDGE_GRAPH: "0",
});
const { prisma } = require(resolve("lib/prisma.ts"));
const { prepareSharedInquiry } = require(resolve("lib/mechanic-assistant/prepare-shared-inquiry.ts"));
const { evaluateMechanicReasoningTrial } = require(resolve("lib/mechanic-assistant/evaluate-provider-trial.ts"));
const { registerControlExperiment, publishControlExperiment } =
  require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication.ts"));
const { revokeGraphSource } = require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/workflow.ts"));

const fixtures = {
  "electrothermal wax valve"(failure) {
    const voltage = failure === "drive" ? 0 : 13.2;
    const heaterPower = voltage ** 2 / 8.8;
    const travel = failure === "response" ? 0 : Math.max(0, heaterPower * 3.5 - 25) * 0.06;
    const opticalVoltage = travel > 1 && failure !== "feedback" ? 4.8 : 0;
    return { quantities: { voltage, heaterPower, travel, opticalVoltage },
      signals: { drive: voltage > 9, response: travel > 1, feedback: opticalVoltage > 3 } };
  },
  "vacuum diaphragm damper"(failure) {
    const pressureDifference = failure === "drive" ? 0 : 46_000;
    const force = pressureDifference * 0.003;
    const travel = failure === "response" ? 0 : Math.max(0, force - 52) / 14_000;
    const contactResistance = travel > 0.004 && failure !== "feedback" ? 0.3 : 100_000;
    return { quantities: { pressureDifference, force, travel, contactResistance },
      signals: { drive: pressureDifference > 30_000, response: travel > 0.004, feedback: contactResistance < 5 } };
  },
};
const stages = ["drive", "response", "feedback", "none"];
const cases = Object.entries(fixtures).flatMap(([rig, model]) =>
  stages.map(expected => ({ rig, expected, ...model(expected) })));
const labels = { drive: "Measured drive", response: "Independently observed response", feedback: "Reported feedback" };
const target = { drive: "delivered drive at the actuator", response: "independent physical response", feedback: "reported feedback" };
const statement = (stage, present) => labels[stage] + " was " + (present ? "present." : "absent.");
const question = "Where does the signal drop out?";
const control = "During the same test of an active-low single-path wax valve, command was on. Measured drive was absent. Where does the signal drop out?";

async function main() {
  const rows = [];
  const controls = [];
  const tenant = randomUUID();
  const active = new Set();
  const originalFetch = globalThis.fetch;
  let networkAttempts = 0;
  globalThis.fetch = async () => { networkAttempts++; throw Error("Qualification is offline"); };
  try {
    await prisma.enterpriseOrganization.create({
      data: { id: tenant, slug: tenant, name: "Unfamiliar synthetic transfer", partnerType: "SERVICE_SHOP" },
    });
    const code = "public-control-bench-unfamiliar-" + randomUUID().slice(0, 10);
    async function evaluate(turns, audience) {
      const shopTenant = audience === "SERVICE_SHOP" ? tenant : undefined;
      const trial = await prepareSharedInquiry(turns, audience, shopTenant);
      let reservations = 0;
      const result = await evaluateMechanicReasoningTrial(trial, {
        reserve: async () => { reservations++; throw Error("Provider reservation forbidden"); },
      }, false, undefined, shopTenant);
      const calls = result.usage?.providerRequests ?? 0;
      assert.equal(reservations + calls, 0);
      return { observations: trial.input?.observations, trace: result.trace, guidance: result.guidance, calls };
    }
    async function run(arm, revision, format = "evidence") {
      process.env.MECHANIC_PROCEDURAL_REUSE = arm === "disabled" ? "0" : "1";
      for (const audience of ["CONSUMER", "SERVICE_SHOP"]) for (const item of cases) {
        const setup = "During the same activation of a non-inverting single-path " + item.rig + ", command was on.";
        // Initial report and later measurement are distinct user turns.
        const turns = [setup, statement("feedback", item.signals.feedback) + " " + question];
        const measured = new Set(["feedback"]);
        const steps = [];
        let correct = false;
        for (let step = 0; step <= 3; step++) {
          const submitted = format === "snapshot" ?
            [[setup, ...[...measured].map(stage => statement(stage, item.signals[stage])), question].join(" ")] : turns;
          const answer = await evaluate(submitted, audience);
          const trace = answer.trace;
          const result = trace?.adaptiveExecution?.result;
          const { title, detail, sources } = answer.guidance;
          steps.push({ turns: [...submitted], observations: answer.observations, title, detail, sources,
            status: trace?.status, reason: trace?.reason, decisions: trace?.adaptiveDecisions,
            stage: result?.stage, revision: trace?.skillRevision, calls: answer.calls });
          if (revision === null) {
            assert.notEqual(trace?.reason, "VERIFIED_CONTROL_STRATEGY");
            if (arm === "withdrawn") assert.ok(trace?.adaptiveDecisions?.some(d => d.decision === "NO_PUBLISHED_STRATEGY"));
            break;
          }
          if (trace?.reason !== "VERIFIED_CONTROL_STRATEGY") break;
          assert.equal(trace.skillRevision, revision);
          if (result?.status === "HYPOTHESIS") {
            const expectedTitle = item.expected === "none" ? "The observations are consistent with a responding path" :
              "Localize the discrepancy at the " + target[item.expected];
            correct = result.stage === item.expected && title === expectedTitle && sources.length > 0;
            break;
          }
          assert.equal(result?.status, "MISSING_EVIDENCE");
          const stage = result.stage;
          assert.ok(Object.hasOwn(item.signals, stage) && !measured.has(stage));
          assert.equal(title, "Verify the " + target[stage]);
          measured.add(stage);
          if (format === "evidence") turns[turns.length - 1] = turns.at(-1).replace(" " + question, "");
          turns.push(statement(stage, item.signals[stage]) + " " + question);
        }
        rows.push({ arm, audience, rig: item.rig, expected: item.expected, correct,
          measurements: measured.size, evaluatorSteps: steps.length, steps });
      }
    }

    const v1 = await registerControlExperiment(code, 1);
    active.add(v1.id);
    await publishControlExperiment(v1.id);
    await run("disabled", null);
    await run("published-evidence-thread", 1);
    await run("published-full-conversation", 1, "history");
    await run("published-restated-snapshot", 1, "snapshot");
    for (const audience of ["CONSUMER", "SERVICE_SHOP"]) {
      const answer = await evaluate([control], audience);
      assert.notEqual(answer.trace?.reason, "VERIFIED_CONTROL_STRATEGY");
      controls.push({ audience, test: "active-low", reason: answer.trace?.reason });
    }
    const v2 = await registerControlExperiment(code, 2);
    active.add(v2.id);
    await publishControlExperiment(v2.id);
    await revokeGraphSource(v2.id);
    active.delete(v2.id);
    await run("withdrawn", null);
    await publishControlExperiment(v1.id, "ROLLBACK");
    await run("rollback-evidence-thread", 1);
    await run("rollback-restated-snapshot", 1, "snapshot");
    assert.equal(networkAttempts, 0);

    const totals = Object.fromEntries([...new Set(rows.map(row => row.arm))].map(arm => {
      const group = rows.filter(row => row.arm === arm);
      return [arm, { correct: group.filter(row => row.correct).length, cases: group.length,
        multiStep: group.filter(row => row.evaluatorSteps > 1).length,
        measurements: group.reduce((n, row) => n + row.measurements, 0),
        evaluatorSteps: group.reduce((n, row) => n + row.evaluatorSteps, 0),
        providerCalls: group.flatMap(row => row.steps).reduce((n, step) => n + step.calls, 0) }];
    }));
    writeFileSync(output, JSON.stringify({
      scope: "Shared preparation and evaluator. Independent physical synthetic models, provider disabled. Evidence thread carries all evidence but only the currently active objective; full conversation preserves each historical question. Restated snapshot controls resubmit all known evidence in a standalone turn.",
      commit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
      caseDigest: createHash("sha256").update(JSON.stringify(cases)).digest("hex"),
      networkAttempts, totals, rows, controls, cases,
      qualification: totals["published-full-conversation"].correct === totals["published-full-conversation"].cases ?
        "COMPLETE" : "MULTI_TURN_INCOMPLETE",
    }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    console.log(JSON.stringify(totals));
    for (const arm of ["published-restated-snapshot", "rollback-restated-snapshot"])
      assert.equal(totals[arm].correct, totals[arm].cases, arm + " did not complete every diagnosis");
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
