import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { z } from "zod";

const panel = z.array(z.strictObject({
  id: z.string().max(80).min(1),
  question: z.string().trim().max(500).min(1),
})).min(1).max(25);

async function main() {
  const [questionsPath, expectedDigest, outputPath] = process.argv.slice(2);
  if (!questionsPath || !expectedDigest || !outputPath) throw Error("Supply question file, SHA-256 and a new output path.");
  const bytes = readFileSync(questionsPath);
  const digest = createHash("sha256").update(bytes).digest("hex");
  assert.equal(digest, expectedDigest);
  const inquiries = panel.parse(JSON.parse(bytes.toString("utf8")));
  assert.equal(new Set(inquiries.map(row => row.id)).size, inquiries.length, "Duplicate inquiry identity");
  Object.assign(process.env, {
    GROQ_API_KEY: "", MECHANIC_EXECUTABLE_KNOWLEDGE: "0", MECHANIC_KNOWLEDGE_GRAPH: "0", MECHANIC_PROCEDURAL_REUSE: "0",
  });

  const { prepareSharedInquiry } = await import("../../lib/mechanic-assistant/prepare-shared-inquiry");
  const { evaluateMechanicReasoningTrial } = await import("../../lib/mechanic-assistant/evaluate-provider-trial");
  const records = [];
  for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
    for (const inquiry of inquiries) {
      const start = performance.now();
      const trial = await prepareSharedInquiry([inquiry.question], audience);
      const result = await evaluateMechanicReasoningTrial(trial, {
        reserve: async () => { throw Error("Offline evaluation does not reserve provider tokens."); },
      });
      assert.ok(!result.usage?.providerRequests);
      records.push({
        id: inquiry.id,
        audience,
        decision: result.decision,
        guidance: result.guidance,
        trace: "trace" in result ? result.trace : undefined,
        providerRequests: 0,
        latencyMs: Math.round(performance.now() - start),
      });
    }
  }
  writeFileSync(outputPath, JSON.stringify({ version: 1, inquirySha256: digest, records }, null, 2) + "\n", {
    flag: "wx", mode: 0o600,
  });
}

main().catch(error => { console.error(error); process.exitCode = 1; });
