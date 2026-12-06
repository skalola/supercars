// Run from an isolated export. Instrument only the existing evaluator's result
// serialization, leaving all application calls and their closures intact.
const { readFileSync } = require("node:fs");
const { resolve, dirname } = require("node:path");
const Module = require("node:module");
const { createHash } = require("node:crypto");
const requireFrozen = Module.createRequire(resolve("package.json"));
const file = resolve("scripts/mechanic-transfer/application-ablations.ts");
const raw = readFileSync(file, "utf8");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const expected =
  "06b8e3a6384e99a86eed2e968b933f3d5da42a5ccff328008b37e66501aae79b";
if (sha(raw) !== expected)
  throw Error("Run against the declared frozen evaluator");
const inject = (s, from, to) => {
  if (s.split(from).length !== 2)
    throw Error("Unexpected frozen instrumentation site");
  return s.replace(from, to);
};
let instrumented = inject(
  raw,
  'let answer = "",',
  'let executionReceipt = null; let answer = "",',
);
instrumented = inject(
  instrumented,
  "calls = run.providerRequests;",
  `const evidence = await prisma.enterpriseRecoveryAgentRun.findUniqueOrThrow({where:{id:run.runId},select:{id:true,status:true,lastErrorCode:true}}); executionReceipt = {id:evidence.id,status:evidence.status,issue:evidence.lastErrorCode,trace:result.reasoningTrace??null}; calls = run.providerRequests;`,
);
instrumented = inject(
  instrumented,
  "rows.push({",
  "rows.push({executionReceipt,",
);
const ts = requireFrozen("typescript");
const mod = new Module(file);
mod.filename = file;
mod.paths = Module._nodeModulePaths(dirname(file));
mod.require = Module.createRequire(file);
mod._compile(
  ts.transpileModule(instrumented, {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
  file,
);
