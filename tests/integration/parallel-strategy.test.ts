import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { getE2eEnvironment } from "../e2e/environment";
import { parallelInvestigationInput } from "../../modules/mechanic-intelligence/domain/control-investigation-strategy";

test("parallel bench publication, revision, withdrawal and rollback scope current findings", async () => {
  process.env.DATABASE_URL = getE2eEnvironment().databaseUrl;
  const { prisma } = await import("../../lib/prisma");
  const { revokeGraphSource } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { investigateWithPublishedParallel, publishParallelExperiment, registerParallelExperiment } =
    await import("../../modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication");

  const code = "public-parallel-bench-" + randomUUID();
  const sources = new Set<string>();
  const controls = [
    ["OWNER", "Two parallel pumps feed a common outlet at steady state with no reverse flow. Pump A delivers 0 L/min. Combined outlet measures 9.5 litres per minute. Which pump is feeding the outlet?", "b-only"],
    ["SHOP", "Two parallel feeds supply a common bus at a steady operating point with no backfeed. First feed reads 400 mA. Second feed measures 0.6 A. Common bus reads 1 A. Can you tell me which feeds are supplying the load?", "both"],
  ] as const;
  const check = async (revision: number | null) => {
    for (const [audience, inquiry, hypothesis] of controls) {
      const signals = parallelInvestigationInput([inquiry]);
      assert.ok(signals);
      const result = await investigateWithPublishedParallel(signals, audience);
      assert.equal(result?.revision ?? null, revision);
      if (result) {
        assert.equal(result.result.status, "HYPOTHESIS");
        assert.equal(result.result.hypothesis, hypothesis);
      }
    }
  };
  try {
    await check(null);
    for (const revision of [1, 2]) {
      const source = await registerParallelExperiment(code, revision);
      sources.add(source.id);
      await publishParallelExperiment(source.id);
      await check(revision);
    }
    const [original, replacement] = [...sources];
    await revokeGraphSource(replacement);
    sources.delete(replacement);
    await check(null);
    await publishParallelExperiment(original, "ROLLBACK");
    await check(1);
  } finally {
    for (const id of sources) await revokeGraphSource(id);
    await prisma.$disconnect();
  }
});
