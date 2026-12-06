import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const output = "modules/intelligence-orchestration/domain/commercial-benchmark-receipt.json";
const suites = {
  SERVICE: ["tests/commercial-maintenance-timing.test.ts", "modules/intelligence-orchestration/domain/maintenance-timing.ts"],
  PARTS: ["tests/enterprise-fitment.test.ts", "modules/parts-intelligence/domain/fitment.ts"],
};
const version = "commercial-domain-v2";
const check = process.argv.includes("--check");
const receipt = check ? JSON.parse(readFileSync(output, "utf8")) : { version, generatedAt: new Date().toISOString(), products: {} };
if (receipt.version !== version) throw Error("Unsupported receipt version");
for (const [product, files] of Object.entries(suites)) {
  const hash = createHash("sha256");
  for (const file of [...files, "modules/intelligence-orchestration/domain/benchmark-gate.ts", "scripts/commercial-benchmark-receipt.mjs"]) {
    hash.update(file).update("\0").update(readFileSync(file)).update("\0");
  }
  const sourceDigest = hash.digest("hex");
  if (check) {
    if (receipt.products[product]?.sourceDigest !== sourceDigest) throw Error(product + " benchmark receipt is stale");
    continue;
  }
  const run = spawnSync(process.execPath, ["--import", "tsx", "--test", "--test-reporter=tap", files[0]], { encoding: "utf8" });
  if (run.status !== 0) throw Error(run.stdout + run.stderr);
  const cases = Array.from(run.stdout.matchAll(/^ok \d+ - ([^\n]+)\n\s+---\n\s+duration_ms: ([\d.]+)/gm),
    ([,name,elapsed]) => ({ name, passed: true, elapsedMs: Number(elapsed) }));
  if (!cases.length || cases.length !== Number(run.stdout.match(/^# tests (\d+)/m)?.[1])) throw Error("Incomplete TAP output");
  receipt.products[product] = { sourceDigest, cases };
}
if (!check) writeFileSync(output, JSON.stringify(receipt, null, 2) + "\n");
