import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { getE2eEnvironment } from "../e2e/environment";
import { installLocalCognitiveProvider } from "./local-cognitive-provider";

const cases = [
  "The parking brake actuator measured 1.75 A. The supplied minimum is 2.25 A at that same test point. Does the measured current meet the limit?",
  "The heater pump draws 3 A. The supplied maximum is 3 A on this same test. Does it exceed the limit?",
  "The hydraulic test port pressure measured 475 kPa. The specified minimum is 450 kPa at that same port. Does the pressure meet the limit?",
  "What is the function of the thermostat in the engine coolant circuit?",
  "Explain how a clutch transfers torque when its friction faces are clamped together.",
] as const;
test("verified bounds and authorized principles reach both runtime services", async (t) => {
  Object.assign(process.env, getE2eEnvironment().env, {
    MECHANIC_KNOWLEDGE_GRAPH: "1",
    MECHANIC_PROCEDURAL_REUSE: "0",
    GROQ_API_KEY: "intercepted-local-only",
    RECOVERY_AI_MAX_TOKENS_PER_MINUTE: "100000",
  });
  installLocalCognitiveProvider(t);
  const { prisma } = await import("@/lib/prisma");
  const { runConsumerMechanicReasoning, runShopEngineeringInquiry } = await import(
    "@/lib/enterprise/recovery-agent-runs"
  );
  const { civilianPrinciples } = await import(
    "@/modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles"
  );
  const { workshopRelationships } = await import(
    "@/modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships"
  );
  const org = randomUUID(),
    user = randomUUID();
  process.env.MECHANIC_PROVIDER_ORGANIZATIONS = org;
  const principal = {
    id: randomUUID(),
    keyId: randomUUID(),
    tenantId: org,
    name: "Engineering transfer",
    environment: "test" as const,
    manufacturerSlugs: ["*"],
    scopes: ["mechanic:read" as const],
  };
  try {
    await prisma.enterpriseOrganization.create({
      data: { id: org, slug: org, name: "Evidence transfer", partnerType: "SERVICE_SHOP" },
    });
    await prisma.user.create({ data: { id: user, role: "ADMIN" } });
    await civilianPrinciples(true);
    await workshopRelationships(true);
    let principleId = "";
    for (const [index, q] of cases.entries())
      for (const who of ["OWNER", "SHOP"] as const) {
        const run =
          who === "OWNER"
            ? await runConsumerMechanicReasoning(
                { organizationId: org, actorUserId: user, idempotencyKey: randomUUID() },
                [q],
              )
            : await runShopEngineeringInquiry(principal, [q], "lab", randomUUID());
        const result = JSON.parse(JSON.stringify(run?.result ?? {}));
        assert.ok(run?.runId);
        const trace = result.reasoningTrace;
        if (index < 4) {
          assert.equal(trace.mode, "VERIFIED_INTERPRETATION");
          assert.equal(run.providerRequests, 0);
          assert.equal(run.totalTokens, 0);
        }
        if (index < 3) {
          assert.match(
            result.guidance.title,
            [
              /0.5 A below.*does not meet the supplied minimum/i,
              /equals.*meets the supplied maximum/i,
              /25 kPa above.*meets the supplied minimum/i,
            ][index],
          );
          if (trace.calculations[0]?.op === "interval_comparison") {
            // Interval proofs record an explicit verdict instead of the
            // selection planner's contradiction flag.
            assert.equal(trace.status, "VALIDATED");
            assert.equal(trace.request.classification, "SOLVABLE_WITHIN_BOUNDS");
            assert.equal(trace.request.verdict, index === 0 ? "OUTSIDE" : "WITHIN");
            assert.deepEqual(trace.request.observationIds, ["q0", "q1"]);
            assert.deepEqual(trace.calculations[0].args, trace.request.observationIds);
          } else {
            assert.equal(trace.contradiction, false);
          }
        }
        if (index === 3) {
          assert.ok(result.guidance.sources.length > 0);
          assert.match(result.guidance.detail, /coolant/i);
          assert.equal(trace.knowledge.length, 1);
          assert.ok(trace.retrieved.some((r: { id: string }) => r.id === trace.knowledge[0]));
          principleId = trace.knowledge[0];
        }
        console.log(
          "INTERPRETATION_RECEIPT " +
            JSON.stringify({
              index,
              who,
              decision: result.decision,
              mode: result.reasoningTrace?.mode,
              knowledge: result.reasoningTrace?.knowledge,
              retrieved: result.reasoningTrace?.retrieved,
              ops: result.reasoningTrace?.calculations?.map((c: { op: string }) => c.op),
              title: result.guidance?.title,
              detail: result.guidance?.detail,
              sources: result.guidance?.sources,
              calls: run?.providerRequests,
              tokens: run?.totalTokens,
            }),
        );
      }
    // Withdraw a single channel, exercise a new inquiry, and keep the other grant live.
    const edge = await prisma.mechanicAssertion.findUniqueOrThrow({ where: { id: principleId } });
    try {
      await prisma.mechanicAssertion.update({
        where: { id: edge.id },
        data: { uses: edge.uses.filter((u) => u !== "CONSUMER_DISPLAY") },
      });
      const withdrawn = await runConsumerMechanicReasoning(
        { organizationId: org, actorUserId: user, idempotencyKey: randomUUID() },
        [cases[3]],
      );
      const retained = await runShopEngineeringInquiry(principal, [cases[3]], "lab", randomUUID());
      const deniedTrace = JSON.parse(JSON.stringify(withdrawn?.result ?? {})).reasoningTrace;
      const allowedTrace = JSON.parse(JSON.stringify(retained?.result ?? {})).reasoningTrace;
      assert.ok(!deniedTrace?.knowledge?.includes(edge.id));
      assert.ok(!deniedTrace?.retrieved?.some((row: { id: string }) => row.id === edge.id));
      assert.deepEqual(allowedTrace.knowledge, [edge.id]);
    } finally {
      await prisma.mechanicAssertion.update({ where: { id: edge.id }, data: { uses: edge.uses } });
    }
  } finally {
    await prisma.enterpriseOrganization.deleteMany({ where: { id: org } });
    await prisma.user.deleteMany({ where: { id: user } });
    await prisma.$disconnect();
  }
});
