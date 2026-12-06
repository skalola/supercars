// Run with node --import tsx from the frozen export. The two in-memory
// instrumented modules identify a rejection site. Production still supplies
// the real plan and verifier; only the duplicate replay throws a diagnostic.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve, dirname, basename } = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const Module = require("node:module");
const requireFrozen = Module.createRequire(resolve("package.json"));
const ts = requireFrozen("typescript");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const root = process.argv[2];
const driver = process.env.COGNITIVE_LOCAL_MODEL;
assert.equal(
  hash(readFileSync(driver)),
  "47ff1067d02efae8e07cb493a257b67a61809151ed78e22e3615f84785dcc094",
);
const source = (name) =>
  resolve("modules/mechanic-intelligence/domain", name + ".ts");
function instrument(name, overrides = {}) {
  const file = source(name);
  const lines = readFileSync(file, "utf8").split("\n");
  const compiled = ts.transpileModule(
    lines
      .map((s, i) =>
        s.replace(
          /return null;/g,
          () =>
            'throw new Error("rejection:' +
            basename(file) +
            ":" +
            (i + 1) +
            '");',
        ),
      )
      .join("\n"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const mod = new Module(file);
  mod.filename = file;
  mod.paths = Module._nodeModulePaths(dirname(file));
  const load = Module.createRequire(file);
  mod.require = (id) => overrides[id] ?? load(id);
  mod._compile(compiled, file);
  return mod.exports;
}
const engine = requireFrozen(source("cognitive-investigation"));
const { prepareVehicleReasoning } = requireFrozen(
  resolve(
    "modules/intelligence-orchestration/application/reason-about-vehicle.ts",
  ),
);
const { MECHANIC_GENERAL_PROFILES } = requireFrozen(
  source("assistant-profiles"),
);
const probe = instrument("cognitive-investigation", {
  "./engineering-plan": instrument("engineering-plan"),
});
const reports = JSON.parse(
  readFileSync(resolve(root, "qualification/candidate-2-attribution.json")),
);
const rows = reports.filter(
  (r) => r.arm === "normal" && r.signals.some((s) => s.error),
);
assert.equal(rows.length, 27);
for (const r of rows) {
  const trace = r.signals[0];
  assert.equal(trace.mode, "UNRESOLVED_COMPARISON");
  assert.deepEqual(trace.retrieved, []);
  const qs = JSON.parse(
    readFileSync(resolve(root, "qualification-2", r.form, "questions.json")),
  );
  const turns = [qs.find((q) => q.domain === r.domain).question];
  const profile =
    MECHANIC_GENERAL_PROFILES[
      r.audience === "OWNER" ? "CONSUMER" : "SERVICE_SHOP"
    ];
  const prepared = prepareVehicleReasoning(
    turns,
    { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] },
    [],
    new Date(),
    true,
  );
  assert.equal(prepared.input?.cognitive, r.audience);
  assert.deepEqual(prepared.input.observations, turns);
  const original = readFileSync(
    resolve(root, "qualification-2", r.form, "first-attempt.jsonl"),
    "utf8",
  )
    .trim()
    .split("\n")
    .flatMap((line) => JSON.parse(line).runs ?? [])
    .find((run) => run.id === trace.runId);
  const prompt = engine.prepareCognitiveSelection(turns, [], r.audience);
  const attempts = [];
  const count = ["A1", "A6"].includes(r.domain) ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const result = JSON.parse(
      execFileSync(driver, [], {
        input: JSON.stringify(prompt) + "\n",
        encoding: "utf8",
        timeout: 90000,
      }),
    );
    assert.equal(result.inputTextTokens, original.promptTokens);
    const selected = JSON.parse(result.raw);
    const approved = engine.applyCognitiveSelection(
      turns,
      selected,
      [],
      r.audience,
    );
    let rejectedAt = null;
    try {
      assert.deepEqual(
        probe.applyCognitiveSelection(turns, selected, [], r.audience),
        approved,
      );
    } catch (e) {
      if (!e.message.startsWith("rejection:")) throw e;
      rejectedAt = e.message.slice(10);
      assert.equal(approved, null);
    }
    attempts.push({
      selected,
      rejectedAt,
      accepted: !!approved,
      toolResults: approved?.calculations ?? [],
      inputTokens: result.inputTextTokens,
      outputTokens: result.outputTextTokens,
      ms: result.elapsedMs,
    });
  }
  console.log(
    JSON.stringify({
      form: r.form,
      domain: r.domain,
      audience: r.audience,
      runId: trace.runId,
      receiptSha256: r.receiptSha256,
      recorded: {
        status: "semantic rejection after parsed provider plan",
        error: trace.error,
        tools: trace.tool,
        retrieved: trace.retrieved,
      },
      reconstructedPrompt: prompt,
      attempts,
    }),
  );
}
