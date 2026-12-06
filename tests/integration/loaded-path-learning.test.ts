import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import panel from "../../examples/mechanic-training/adaptive-implementation/loaded-path-transfer.json";
import {
  publicPathExercises,
  voltageBalance,
} from "../../modules/mechanic-intelligence/domain/loaded-path-experience";
import { getE2eEnvironment } from "../e2e/environment";
import { installLocalCognitiveProvider } from "./local-cognitive-provider";

test("two public fan experiences transfer a verified measurement comparison to other electrical loads", async (t) => {
  Object.assign(process.env, getE2eEnvironment().env, {
    MECHANIC_KNOWLEDGE_GRAPH: "1",
    MECHANIC_PROCEDURAL_REUSE: "1",
    GROQ_API_KEY: "local-intercept-only",
    RECOVERY_AI_MAX_TOKENS_PER_MINUTE: "15000",
  });
  installLocalCognitiveProvider(t);
  const { prisma } = await import("@/lib/prisma");
  const { workshopRelationships } =
    await import("@/modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships");
  const { consolidatePathRuns, pathSkill, withdrawPathSkill } =
    await import("@/modules/mechanic-intelligence/infrastructure/knowledge/loaded-path-skill");
  const { reuseObjectiveSkill } =
    await import("@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation");
  const { cognitivePassages } =
    await import("@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const { runAdaptiveProviderPilot, runConsumerMechanicReasoning, runShopEngineeringInquiry } =
    await import("@/lib/enterprise/recovery-agent-runs");
  const org = randomUUID(),
    user = randomUUID();
  const admit = () => ({ organizationId: org, actorUserId: user, idempotencyKey: randomUUID() });
  process.env.MECHANIC_PROVIDER_ORGANIZATIONS = org;
  const principal = {
    id: randomUUID(),
    name: "Local transfer check",
    keyId: randomUUID(),
    tenantId: org,
    environment: "test" as const,
    manufacturerSlugs: ["*"],
    scopes: ["mechanic:read" as const],
  };
  try {
    assert.equal(
      await prisma.mechanicAssertion.count({ where: { subject: pathSkill } }),
      0,
      "Use a fresh local schema",
    );
    await workshopRelationships(true);
    const edge = await prisma.mechanicAssertion.findFirstOrThrow({
      where: { subject: voltageBalance, source: { code: "scd-workshop-relationships" } },
    });
    await prisma.enterpriseOrganization.create({
      data: { id: org, slug: org, name: "Path exercise lab", partnerType: "SERVICE_SHOP" },
    });
    await prisma.user.create({ data: { id: user, role: "ADMIN" } });
    const ids: string[] = [];
    await assert.rejects(
      runAdaptiveProviderPilot(admit(), "CONSUMER", [panel[0].question], "LOADED_PATH"),
      /registered public/,
    );
    for (const message of publicPathExercises) {
      const run = await runAdaptiveProviderPilot(admit(), "CONSUMER", [message], "LOADED_PATH");
      assert.ok("runId" in run && run.runId, JSON.stringify(run));
      ids.push(run.runId);
    }
    await assert.rejects(consolidatePathRuns(org, [ids[0], ids[0]], edge.id, "PROPOSE"));
    await assert.rejects(consolidatePathRuns(randomUUID(), ids, edge.id, "PROPOSE"));
    await assert.rejects(consolidatePathRuns(org, ids, edge.id, "PUBLISH"));
    const proposed = await consolidatePathRuns(org, ids, edge.id, "PROPOSE");
    assert.equal(proposed.status, "PENDING");
    const known = await cognitivePassages([panel[0].question], { channel: "CONSUMER_DISPLAY" });
    assert.equal(await reuseObjectiveSkill([panel[0].question], known, "OWNER"), null);
    const skill = await consolidatePathRuns(org, ids, edge.id, "PUBLISH");
    assert.equal((await consolidatePathRuns(org, ids, edge.id, "PUBLISH")).id, skill.id);
    for (const reuse of [false, true]) {
      process.env.MECHANIC_PROCEDURAL_REUSE = reuse ? "1" : "0";
      for (const item of [...panel.filter((p) => p.load !== undefined), {
        question:"The washer pump is under load. Referenced to the negative battery terminal, the battery reads 14 V, feed reads 13.75 V and return reads 1.5 V. Which side has the larger voltage loss?",
        load:12.25, supply:0.25, return:1.5, side:"Return",
      }]) {
        const turns = [item.question];
        for (const audience of ["OWNER", "SHOP"] as const) {
          const start = performance.now();
          const run =
            audience === "OWNER"
              ? await runConsumerMechanicReasoning(admit(), turns)
              : await runShopEngineeringInquiry(principal, turns, "local-model", randomUUID());
          assert.ok(run);
          const { guidance, reasoningTrace: trace } = JSON.parse(JSON.stringify(run.result));
          const correct =
            guidance.title.includes("load is " + item.load + " V") &&
            guidance.title.includes("Supply-side loss is " + item.supply + " V") &&
            guidance.title.includes("return-side loss is " + item.return + " V") &&
            guidance.title.includes(item.side + " wiring accounts for the larger loss.");
          console.log(
            "PATH_RECEIPT " +
              JSON.stringify({
                audience,
                reuse,
                component: item.question.split(" is ")[0],
                correct,
                calls: run.providerRequests,
                promptTokens: run.promptTokens ?? 0,
                completionTokens: run.completionTokens ?? 0,
                lookups: trace?.retrievalOperations,
                wallMs: Math.round(performance.now() - start),
                mode: trace?.mode,
                skillId: trace?.skillId,
              }),
          );
          assert.equal(run.providerRequests, reuse ? 0 : 1);
          if (reuse) {
            assert.equal(correct, true, JSON.stringify(guidance));
            assert.equal(trace.skillId, skill.id);
            assert.equal(trace.skillRevision, 1);
            assert.ok(guidance.sources.some((s: { href: string }) => s.href === edge.locator));
          }
        }
      }
    }
    for (const item of [...panel.filter((p) => p.eligible === false),
      {question:"The washer pump is commanded on. Referenced to the negative battery terminal, the battery reads 14 V, feed reads 13.75 V and return reads 1.5 V. Which side has the larger voltage loss?"},
      {question:"The washer pump is under load. Referenced to the negative battery terminal, the battery reads 14 V, feed reads 13.75 V and return reads 16 V. Which side has the larger voltage loss?"},
    ]) {
      for (const who of ["SHOP", "OWNER"] as const) {
        let queries = 0;
        assert.equal(await reuseObjectiveSkill([item.question], known, who, () => queries++), null);
        assert.equal(queries, 0);
      }
    }
    // Check against a previously fetched passage, so invalidation cannot depend on a fresh search.
    await prisma.mechanicKnowledgeSource.update({ where: { id: edge.sourceId }, data: { active: false } });
    for (const who of ["SHOP", "OWNER"] as const)
      assert.equal(await reuseObjectiveSkill([panel[0].question], known, who), null);
    await prisma.mechanicKnowledgeSource.update({ where: { id: edge.sourceId }, data: { active: true } });
    await withdrawPathSkill(skill.id);
    for (const who of ["SHOP", "OWNER"] as const)
      assert.equal(await reuseObjectiveSkill([panel[0].question], known, who), null);
    await assert.rejects(consolidatePathRuns(org, ids, edge.id, "PUBLISH"), /withdrawn/);
  } finally {
    await prisma.enterpriseOrganization.deleteMany({ where: { id: org } });
    await prisma.user.deleteMany({ where: { id: user } });
    await prisma.$disconnect();
  }
});
