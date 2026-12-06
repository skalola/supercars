// Evaluation only. Run from a clean, frozen export against the existing
// disposable published graph. No feature switches are exposed to the application.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const load = require("node:module").createRequire(resolve("package.json"));
const from = (path) => load(resolve(path));
const digest = (x) => createHash("sha256").update(x).digest("hex");
const directory = process.argv[2];
const read = (name) => readFileSync(resolve(directory, name));
const panel = JSON.parse(read("panel.json"));
const reference = JSON.parse(read("panel-results.json"));
assert.equal(digest(read("panel.json")), reference.panelSha256);
const features = [
  "audience",
  "context",
  "safety",
  "observations",
  "tools",
  "retrieval",
  "validation",
  "procedures",
];
const cumulative = [..."ABCDEFGHI"].map((arm, i) => ({
  arm,
  set: new Set(features.slice(0, i)),
}));
const without = features.map((feature) => ({
  arm: "without-" + feature,
  set: new Set(features.filter((f) => f !== feature)),
}));
const variants = [
  ...cumulative,
  ...without,
  { arm: "native-and-plan", set: new Set(features) },
];
const answerSchema = {
  type: "object",
  properties: { answer: { type: "string" } },
  required: ["answer"],
};
const domain = (path) =>
  from("modules/mechanic-intelligence/domain/" + path + ".ts");
const { prepareCognitiveSelection, applyCognitiveSelection } = domain(
  "cognitive-investigation",
);
const { presentEngineeringInquiry } = domain("cognitive-guidance");
const { replayMechanicConversation } = domain("diagnostic-investigation");
const { verifiedInterpretation } = domain("verified-interpretation");
const local = from("tests/e2e/environment.ts").getE2eEnvironment();
Object.assign(process.env, local.env, {
  MECHANIC_KNOWLEDGE_GRAPH: "1",
  MECHANIC_PROCEDURAL_REUSE: "1",
});
const { cognitivePassages } = from(
  "modules/mechanic-intelligence/infrastructure/knowledge/retrieval.ts",
);
const { reuseObjectiveSkill } = from(
  "modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation.ts",
);
const { prisma } = from("lib/prisma.ts");
const binary = process.env.COGNITIVE_LOCAL_MODEL;
assert.equal(
  digest(readFileSync(binary)),
  "47ff1067d02efae8e07cb493a257b67a61809151ed78e22e3615f84785dcc094",
);
function infer(schema, system, user) {
  return JSON.parse(
    execFileSync(binary, [], {
      input: JSON.stringify({ schema, system, user }) + "\n",
      encoding: "utf8",
      timeout: 90000,
    }),
  );
}
function textOf(g) {
  return [g.title, g.detail, g.question, ...(g.nextChecks ?? [])]
    .filter(Boolean)
    .join(" ");
}
async function run({ arm, set }, item, audience) {
  const t = performance.now();
  const has = (x) => set.has(x);
  const turns = has("context") ? item.q : item.q.slice(-1);
  const row = {
    arm,
    audience,
    domain: item.domain,
    turns: turns.length,
    answer: "",
    calls: 0,
    input: 0,
    output: 0,
    tools: [],
    retrieved: [],
    retrievalOperations: 0,
    mode: null,
    executionError: null,
    proposed: null,
    ms: 0,
    costUSD: 0,
  };
  const baseline = replayMechanicConversation(turns, {})?.guidance;
  if (has("safety") && baseline?.urgency === "IMMEDIATE") {
    row.answer = textOf(baseline);
    row.mode = "SAFETY";
    row.ms = performance.now() - t;
    return row;
  }
  const telemetry = { queries: 0 };
  const passages = has("retrieval")
    ? await cognitivePassages(turns, {
        provider: true,
        channel: audience === "OWNER" ? "CONSUMER_DISPLAY" : "B2B_API",
        telemetry,
      })
    : [];
  row.retrieved = passages.flatMap((p) => p.assertionIds ?? []);
  row.retrievalOperations = telemetry.queries;
  const finishPlan = (plan, mode) => {
    row.answer = textOf(
      presentEngineeringInquiry(
        plan,
        baseline?.urgency ?? "UNDETERMINED",
        turns,
      ).guidance,
    );
    row.tools = plan.calculations;
    row.mode = mode;
  };
  if (has("procedures")) {
    const skill = await reuseObjectiveSkill(
      turns,
      passages,
      audience,
      () => row.retrievalOperations++,
    );
    if (skill && has("tools")) finishPlan(skill.plan, "VALIDATED_PROCEDURE");
    if (!row.mode) {
      const verified = verifiedInterpretation(turns, passages, audience);
      if (verified && (has("tools") || !verified.calculations.length))
        finishPlan(verified, "VERIFIED_INTERPRETATION");
    }
  }
  if (!row.mode) {
    const p = prepareCognitiveSelection(turns, passages, audience),
      ctx = JSON.parse(p.user);
    const structured = has("validation");
    let schema = structured
      ? structuredClone(p.schema)
      : structuredClone(answerSchema);
    const modelAudience = has("audience") ? { audience: ctx.audience } : {};
    let user;
    if (structured) {
      if (!has("audience")) delete ctx.audience;
      if (!has("observations")) {
        delete ctx.workshop;
        delete ctx.questions;
        delete ctx.readings;
      }
      if (!has("tools")) schema.properties.calculation.enum = ["none"];
      if (arm === "native-and-plan") {
        schema.properties.answer = { type: "string" };
        schema.required.push("answer");
      }
      user = JSON.stringify(ctx);
    } else {
      const nativeContext = { ...modelAudience };
      if (has("observations"))
        Object.assign(nativeContext, {
          workshop: ctx.workshop ?? [],
          spans: ctx.spans,
          readings: ctx.readings,
        });
      if (passages.length)
        nativeContext.authorizedPassages = passages.map((p) => p.text);
      if (has("tools")) {
        schema.properties.calculation = p.schema.properties.calculation;
        schema.required.push("calculation");
      }
      user =
        turns.join("\n") +
        (Object.keys(nativeContext).length
          ? "\n" + JSON.stringify(nativeContext)
          : "");
    }
    const system = structured
      ? p.system +
        (arm === "native-and-plan"
          ? " Also answer the question concisely in answer."
          : "")
      : "Answer the vehicle question concisely." +
        (has("tools")
          ? " You may nominate a listed calculation when it answers the request."
          : "");
    row.promptSha256 = digest(JSON.stringify({ system, user, schema }));
    row.calls = 1;
    const r = infer(schema, system, user);
    row.input = r.inputTextTokens;
    row.output = r.outputTextTokens;
    const proposed = JSON.parse(r.raw);
    row.proposed = proposed;
    const { answer, ...selection } = proposed;
    if (structured) {
      const plan = applyCognitiveSelection(
        turns,
        selection,
        passages,
        audience,
      );
      if (plan) finishPlan(plan, "BOUNDED_PROVIDER");
      else {
        row.mode = "REJECTED_SELECTION";
        row.executionError = "VERIFIER_RETURNED_NULL";
        row.answer = textOf(baseline);
      }
      if (arm === "native-and-plan") row.nativeDraft = answer;
    } else {
      row.mode = "NATIVE";
      row.answer = answer;
      if (proposed.calculation && proposed.calculation !== "none") {
        const plan = applyCognitiveSelection(
          turns,
          {
            calculation: proposed.calculation,
            method: "none",
            passage: "none",
            contradiction: "none",
            facts: [],
          },
          passages,
          audience,
        );
        if (plan) finishPlan(plan, "VERIFIED_TOOL");
        else row.executionError = "TOOL_SELECTION_REJECTED";
      }
    }
  }
  row.ms = Math.round(performance.now() - t);
  return row;
}
async function main() {
  const assertions = await prisma.mechanicAssertion.count({
    where: {
      status: "PUBLISHED",
      source: { active: true, organizationId: null },
    },
  });
  assert.equal(assertions, 19);
  for (const variant of variants) {
    for (const audience of ["OWNER", "SHOP"])
      for (const item of panel) {
        const r = await run(variant, item, audience);
        console.log(JSON.stringify(r));
      }
  }
  // Require the metered full-service capture. All earlier layer masks are
  // laboratory-only and cannot change the production execution path.
  for (const [arm, path, commit] of [
    ["J", process.argv[3], reference.applicationCommit],
    ["J-recovery", process.argv[4], "650d8a4"],
  ]) {
    const fullBytes = readFileSync(path);
    const full = JSON.parse(fullBytes);
    assert.equal(full.applicationCommit, commit);
    assert.equal(full.panelSha256, reference.panelSha256);
    assert.equal(full.rows.length, panel.length * 2);
    for (const r of full.rows) {
      assert.equal(r.arm, "E");
      console.log(
        JSON.stringify({
          ...r,
          arm,
          applicationCommit: commit,
          sourceReceiptSha256: digest(fullBytes),
          executionError: r.executionReceipt?.issue ?? null,
          costUSD: 0,
        }),
      );
    }
  }
}
main()
  .finally(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
