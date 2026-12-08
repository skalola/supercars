import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { installLocalCognitiveProvider } from "./local-cognitive-provider";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { getE2eEnvironment } from "../e2e/environment";

test("machine acquisition and supplier revision lifecycle preserve exact support and grants through both services", async (t) => {
  Object.assign(process.env, getE2eEnvironment().env, {
    MECHANIC_KNOWLEDGE_GRAPH: "1",
    GROQ_API_KEY: "intercepted-local-driver",
    MECHANIC_PROCEDURAL_REUSE: "0",
    RECOVERY_AI_MAX_TOKENS_PER_MINUTE: "15000",
  });
  installLocalCognitiveProvider(t);
  const org = randomUUID(),
    user = randomUUID();
  process.env.MECHANIC_PROVIDER_ORGANIZATIONS = org;
  const { runConsumerMechanicReasoning, runShopEngineeringInquiry } = await import(
    "@/lib/enterprise/recovery-agent-runs"
  );
  const principal = {
    id: randomUUID(),
    name: "Synthetic provider lab",
    keyId: randomUUID(),
    tenantId: org,
    environment: "test" as const,
    manufacturerSlugs: ["*"],
    scopes: ["mechanic:read" as const],
  };
  const { prisma } = await import("@/lib/prisma");
  const { acquireEngineeringSource: acquire, verifyEngineeringBytes } = await import(
    "@/modules/mechanic-intelligence/infrastructure/knowledge/engineering-acquisition"
  );
  const { revokeGraphSource } = await import(
    "@/modules/mechanic-intelligence/infrastructure/knowledge/workflow"
  );
  const { cognitivePassages } = await import(
    "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval"
  );
  const code = "synthetic-bench-metrology";
  assert.equal(
    await prisma.mechanicKnowledgeSource.count({ where: { code } }),
    0,
    "Use an isolated supplier fixture database",
  );
  const bytes = await readFile("data/mechanic-manuals/boost-units/bar.hpp");
  assert.throws(() =>
    verifyEngineeringBytes("boost-bar", Buffer.from(bytes.toString().replace("1.0e5", "1.0e6"))),
  );
  try {
    await prisma.enterpriseOrganization.create({
      data: {
        id: org,
        slug: org,
        name: "Synthetic provider lab",
        partnerType: "SERVICE_SHOP",
      },
    });
    await prisma.user.create({ data: { id: user, role: "ADMIN" } });
    const one = await acquire("synthetic-v1");
    const throughAgents = async (stage: string, expected: string[], excluded: string[]) => {
      const question = ["Convert 3.25 bar to Pa"];
      for (const audience of ["OWNER", "SHOP"] as const) {
        const run =
          audience === "OWNER"
            ? await runConsumerMechanicReasoning(
                {
                  organizationId: org,
                  actorUserId: user,
                  idempotencyKey: randomUUID(),
                },
                question,
              )
            : await runShopEngineeringInquiry(principal, question, "local-model", randomUUID());
        assert.ok(run?.runId, `${stage} ${audience} never entered service`);
        const result = JSON.parse(JSON.stringify(run.result));
        const trace = result.reasoningTrace;
        assert.ok(Array.isArray(trace?.retrieved), JSON.stringify(result));
        const evidence = trace.retrieved as { id: string; revision: string }[];
        for (const id of expected)
          assert.ok(
            evidence.some((row) => row.id === id),
            JSON.stringify(evidence),
          );
        for (const id of excluded)
          assert.ok(!evidence.some((row) => row.id === id), JSON.stringify(evidence));
        console.log(
          "SUPPLIER_RECEIPT " +
            JSON.stringify({
              stage,
              audience,
              runId: run.runId,
              evidence,
              expected,
              excluded,
            }),
        );
      }
    };
    assert.equal(one.reviewer, null);
    assert.equal(JSON.parse(one.reviewNote!).technicianConfirmed, false);
    // Distinguish retrieval of the synthetic provider from identical public evidence.
    const { searchPublished } = await import(
      "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval"
    );
    const visible = async (id: string) => {
      for (const channel of ["CONSUMER_DISPLAY", "B2B_API"] as const) {
        const rows = await searchPublished("bar pressure pascals", {
          channel,
          provider: true,
        });
        assert.ok(rows.some((r) => r.id === id));
        assert.ok(
          (
            await cognitivePassages(["Convert the synthetic bench pressure from bar to pascals"], { channel })
          ).some((p) => p.assertionIds.includes(id)),
        );
      }
    };
    const code = await prisma.mechanicAssertion.create({
      data: {
        sourceId: one.sourceId,
        subject: "failure:lab-pressure-sensor",
        predicate: "CAN_CAUSE",
        object: "code:P0192",
        scope: "general",
        statement: "Synthetic pressure circuit code fixture.",
        locator: "lab",
        author: "test",
        reviewer: "independent-fixture-reviewer",
        reviewedAt: new Date(),
        digest: randomUUID(),
        affirmed: true,
        status: "PUBLISHED",
        publishedAt: new Date(),
        uses: one.uses,
        competencies: [],
        conditions: [],
      },
    });
    for (const channel of ["CONSUMER_DISPLAY", "B2B_API"] as const) {
      assert.ok(
        (await cognitivePassages(["P0192"], { channel })).some((p) => p.assertionIds.includes(code.id)),
      );
      assert.ok(
        !(await cognitivePassages(["P0193 pressure circuit"], { channel })).some((p) =>
          p.assertionIds.includes(code.id),
        ),
      );
    }
    await visible(one.id);
    await throughAgents("published", [one.id], []);
    const two = await acquire("synthetic-v2");
    await visible(two.id);
    await throughAgents("revised", [two.id], [one.id]);
    assert.equal(
      (
        await prisma.mechanicAssertion.findUniqueOrThrow({
          where: { id: one.id },
        })
      ).status,
      "SUPERSEDED",
    );
    await assert.rejects(acquire("synthetic-v1"), /rollback/i);
    assert.equal((await acquire("synthetic-v1", "ROLLBACK")).id, one.id);
    await visible(one.id);
    await throughAgents("rolled-back", [one.id], [two.id]);
    await revokeGraphSource(one.sourceId);
    await throughAgents("revoked", [], [one.id, two.id]);
    await assert.rejects(acquire("synthetic-v1"), /rights/);
    await acquire("synthetic-v2", "ROLLBACK");
    const opposing = await prisma.mechanicAssertion.create({
      data: {
        sourceId: two.sourceId,
        subject: two.subject,
        predicate: two.predicate,
        object: two.object,
        scope: "general",
        statement: "Conflicting test evidence",
        locator: "test",
        author: "fixture",
        digest: randomUUID(),
        affirmed: false,
        uses: two.uses,
        competencies: [],
        conditions: [],
      },
    });
    assert.equal((await acquire("synthetic-v2")).status, "QUARANTINED");
    for (const channel of ["CONSUMER_DISPLAY", "B2B_API"] as const)
      assert.ok(
        !(
          await searchPublished("bar pressure pascals", {
            channel,
            provider: true,
          })
        ).some((r) => r.id === two.id || r.id === one.id),
      );
    await prisma.mechanicAssertion.delete({ where: { id: opposing.id } });
  } finally {
    await prisma.enterpriseOrganization.deleteMany({ where: { id: org } });
    await prisma.user.deleteMany({ where: { id: user } });
    await prisma.mechanicAssertion.deleteMany({ where: { source: { code } } });
    await prisma.mechanicKnowledgeSource.deleteMany({ where: { code } });
  }
});

test("public lab experiences publish pressure, volume, length and temperature skills and both actual services reuse them", async (t) => {
  Object.assign(process.env, getE2eEnvironment().env, {
    MECHANIC_KNOWLEDGE_GRAPH: "1",
    MECHANIC_PROCEDURAL_REUSE: "0",
    GROQ_API_KEY: "intercepted-local-driver",
    RECOVERY_AI_MAX_TOKENS_PER_MINUTE: "100000",
  });
  const { prisma } = await import("@/lib/prisma");
  const { acquireEngineeringSource } = await import(
    "@/modules/mechanic-intelligence/infrastructure/knowledge/engineering-acquisition"
  );
  const { directUnitConversion } = await import(
    "@/modules/mechanic-intelligence/domain/engineering-perception"
  );
  const { consolidateObjectiveRuns } = await import(
    "@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation"
  );
  const { runAdaptiveProviderPilot, runConsumerMechanicReasoning, runShopEngineeringInquiry } = await import(
    "@/lib/enterprise/recovery-agent-runs"
  );

  const org = randomUUID(),
    user = randomUUID();
  process.env.MECHANIC_PROVIDER_ORGANIZATIONS = org;
  const principal = {
    id: randomUUID(),
    name: "Lab",
    keyId: randomUUID(),
    tenantId: org,
    environment: "test" as const,
    manufacturerSlugs: ["*"],
    scopes: ["mechanic:read" as const],
  };
  installLocalCognitiveProvider(t);
  const admit = () => ({
    organizationId: org,
    actorUserId: user,
    idempotencyKey: randomUUID(),
  });
  try {
    await prisma.enterpriseOrganization.create({
      data: {
        id: org,
        slug: org,
        name: "Objective unit lab",
        partnerType: "SERVICE_SHOP",
      },
    });
    await prisma.user.create({ data: { id: user, role: "ADMIN" } });
    for (const [key, from, to, factor, offset] of [
      ["boost-bar", "bar", "Pa", 100000, 0],
      ["boost-liter", "L", "m³", 0.001, 0],
      ["boost-yard", "yd", "m", 0.9144, 0],
      ["boost-celsius", "°C", "K", 1, 273.15],
    ] as const) {
      const edge = await acquireEngineeringSource(key);
      const preexisting = await prisma.mechanicAssertion.findFirst({
        where: {
          sourceId: edge.sourceId,
          object: edge.subject,
          predicate: "EXPLAINED_BY",
          author: "policy:objective-conversion-v2",
          status: "PUBLISHED",
        },
      });
      // A replay can benchmark the old path explicitly. A fresh database keeps reuse on for both arms.
      process.env.MECHANIC_PROCEDURAL_REUSE = preexisting ? "0" : "1";
      const ids: string[] = [];
      for (const value of [2.75, 9.25]) {
        const q = `Convert ${value} ${from} to ${to}`;
        const run = await runAdaptiveProviderPilot(admit(), "CONSUMER", [q], true);
        assert.ok("runId" in run && run.runId, JSON.stringify(run));
        ids.push(run.runId);
      }
      assert.equal(directUnitConversion(["Is it safe to drive?", "Convert 3 bar to Pa"]), null);
      assert.equal(directUnitConversion(["Convert 3 bar to Pa and diagnose my brakes"]), null);
      await assert.rejects(consolidateObjectiveRuns(org, [ids[0], ids[0]], edge.id));
      await assert.rejects(consolidateObjectiveRuns(randomUUID(), ids, edge.id));
      for (const reuse of [false, true]) {
        if (reuse) {
          const candidate = await consolidateObjectiveRuns(org, ids, edge.id, "PROPOSE");
          assert.equal(candidate.status, preexisting ? "PUBLISHED" : "PENDING");
          if (!preexisting) {
            const { cognitivePassages } = await import(
              "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval"
            );
            const { reuseObjectiveSkill } = await import(
              "@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation"
            );
            const held = [`Convert 11.625 ${from} to ${to}`];
            assert.equal(
              await reuseObjectiveSkill(
                held,
                await cognitivePassages(held, { channel: "CONSUMER_DISPLAY" }),
                "OWNER",
              ),
              null,
            );
          }
          const skill = await consolidateObjectiveRuns(org, ids, edge.id, "PUBLISH");
          assert.equal(skill.status, "PUBLISHED");
          process.env.MECHANIC_PROCEDURAL_REUSE = "1";
        }
        for (const [audience, value] of [
          ["OWNER", 1.625],
          ["SHOP", 8.125],
        ] as const) {
          const turns = [`Convert ${value} ${from} to ${to}`],
            start = performance.now();
          const run =
            audience === "OWNER"
              ? await runConsumerMechanicReasoning(admit(), turns)
              : await runShopEngineeringInquiry(principal, turns, "local-model", randomUUID());
          assert.ok(run);
          const result = JSON.parse(JSON.stringify(run.result));
          const trace = result.reasoningTrace;
          assert.equal(
            trace?.calculations[0]?.value,
            Number((value * factor + offset).toPrecision(9)),
            JSON.stringify(result),
          );
          assert.equal(trace.calculations[0].unit, to);
          assert.ok(
            trace.retrieved.some(
              (r: { id: string; revision: string }) => r.id === edge.id && r.revision.length === 40,
            ),
          );
          assert.equal(run.providerRequests, reuse ? 0 : 1);
          assert.equal(trace.mode === "VALIDATED_PROCEDURE", reuse);
          console.log(
            "OBJECTIVE_RECEIPT " +
              JSON.stringify({
                freshCandidate: !preexisting,
                audience,
                reuse,
                runId: run.runId,
                mode: trace.mode,
                skill: trace.skillId,
                passage: edge.id,
                retrieved: trace.retrieved,
                retrievalOperations: trace.retrievalOperations,
                tool: trace.calculations[0].op,
                value: trace.calculations[0].value,
                unit: to,
                calls: run.providerRequests,
                inputTokens: run.promptTokens ?? 0,
                outputTokens: run.completionTokens ?? 0,
                wallMs: Math.round(performance.now() - start),
                meteredProviderSpend: 0,
              }),
          );
        }
      }
      const { cognitivePassages } = await import(
        "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval"
      );
      const { reuseObjectiveSkill, withdrawObjectiveSkill } = await import(
        "@/modules/mechanic-intelligence/infrastructure/knowledge/procedural-consolidation"
      );
      const held = [`Convert 11.625 ${from} to ${to}`];
      const known = await cognitivePassages(held, {
        channel: "CONSUMER_DISPLAY",
      });
      for (const who of ["OWNER", "SHOP"] as const) {
        for (const unsafe of [
          held[0] + " and prescribe a repair",
          held[0] + " as a temperature difference",
          "Convert 1 V to L",
        ]) {
          assert.equal(await reuseObjectiveSkill([unsafe], known, who), null);
        }
      }
      if (key === "boost-bar" && !preexisting) {
        const first = await reuseObjectiveSkill(held, known, "OWNER");
        assert.ok(first);
        process.env.MECHANIC_PROCEDURAL_REUSE = "0";
        const next = await runAdaptiveProviderPilot(admit(), "CONSUMER", ["Convert 5.75 bar to Pa"], true);
        assert.ok("runId" in next && next.runId);
        const newIds = [ids[0], next.runId];
        const candidate = await consolidateObjectiveRuns(org, newIds, edge.id, "PROPOSE", first.skillId);
        assert.equal(candidate.status, "PENDING");
        const revised = await consolidateObjectiveRuns(org, newIds, edge.id, "PUBLISH", first.skillId);
        assert.equal(revised.revision, first.skillRevision + 1);
        assert.equal((await reuseObjectiveSkill(held, known, "SHOP"))?.skillId, revised.id);
        await withdrawObjectiveSkill(revised.id);
        assert.equal(await reuseObjectiveSkill(held, known, "SHOP"), null);
        const restored = await consolidateObjectiveRuns(org, ids, edge.id, "ROLLBACK");
        assert.equal(restored.id, first.skillId);
        assert.equal((await reuseObjectiveSkill(held, known, "OWNER"))?.skillId, first.skillId);
        await assert.rejects(consolidateObjectiveRuns(org, newIds, edge.id, "PUBLISH", first.skillId));
        console.log(
          "SKILL_LIFECYCLE " +
            JSON.stringify({
              earlier: first.skillId,
              revision: revised.id,
              withdrawn: true,
              restored: restored.id,
            }),
        );
        process.env.MECHANIC_PROCEDURAL_REUSE = "1";
      }
    }
  } finally {
    await prisma.enterpriseOrganization.deleteMany({ where: { id: org } });
    await prisma.user.deleteMany({ where: { id: user } });
    await prisma.$disconnect();
  }
});
