import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { getE2eEnvironment } from "../e2e/environment";

test("owner and shop reasoning services settle a single call and replay a validated answer", async (t) => {
  const { env } = getE2eEnvironment();
  Object.assign(process.env, env, { GROQ_API_KEY: "local-intercept-only" });
  const org = randomUUID(),
    user = randomUUID();
  const { prisma } = await import("../../lib/prisma");
  const { runConsumerMechanicReasoning, runShopEngineeringInquiry } = await import(
    "../../lib/enterprise/recovery-agent-runs"
  );
  const principal = {
    id: randomUUID(),
    name: "Local test",
    keyId: randomUUID(),
    tenantId: org,
    environment: "test" as const,
    manufacturerSlugs: ["*"],
    scopes: ["mechanic:read" as const],
  };
  const questions = [
    "On a DC bench, the accessory motor has 8,000 mV across it and draws 3 A. What electrical power does it absorb?",
  ];
  const key = randomUUID();
  const loaded = ["The accessory motor is under load. Referenced to the negative battery terminal, the battery reads 14 V, feed reads 13.75 V and return reads 1.5 V. Which side has the larger voltage loss?"];
  const loadedKey = randomUUID();
  process.env.MECHANIC_PROCEDURAL_REUSE = "0";
  const workflow = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { cognitivePassages } = await import(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval"
  );
  const graphUse = ["INTERNAL_KNOWLEDGE_REVIEW", "B2B_API", "PROVIDER_CONTEXT"];
  const claim = {
    subject: "principle:accessory-motor-fixture",
    predicate: "PRODUCES",
    object: "quantity:electrical-power",
    scope: "general",
    statement: "Accessory motor electrical power uses voltage across the motor and the current through it.",
    conditions: ["Steady DC bench measurement."],
    uses: graphUse,
    competencies: [],
    locator: "local fixture",
  };
  process.env.MECHANIC_KNOWLEDGE_GRAPH = "1";
  const forShop = () => cognitivePassages(questions, { tenant: org, channel: "B2B_API" });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url: RequestInfo | URL, options?: RequestInit) => {
    assert.equal(String(url), "https://api.groq.com/openai/v1/chat/completions");
    calls++;
    const req = JSON.parse(String(options?.body));
    const ctx = JSON.parse(req.messages[1].content);
    if (!ctx.links?.length) assert.equal(
      ctx.passages.some((p: unknown[]) => p.includes(claim.statement + " " + claim.conditions[0])),
      ctx.audience === "SHOP",
    );
    const schema = req.response_format.json_schema.schema;
    if (!ctx.links?.length) assert.ok(schema.properties.calculation.enum.includes("loaded_path q0 q1 q2"));
    let content = JSON.stringify({
        ...Object.fromEntries(schema.required.map((field:string) => [field, schema.properties[field].type === "array" ? [] : "none"])),
        finding:"ENGINEERING_RESULT", answer:"",
        calculation: ctx.links?.length ? "none" : "loaded_path q0 q1 q2",
        ...(ctx.links?.length ? {link:"e0+e1"} : {}),
        method: "none",
        passage: ctx.links?.length ? "e0" : "none",
        contradiction: "none",
        facts: [],
      }),
      prompt = 100,
      completion = 30;
    const binary = process.env.COGNITIVE_LOCAL_MODEL;
    if (binary) {
      const receipt = JSON.parse(
        execFileSync(binary, [], {
          input: JSON.stringify({ schema, system: req.messages[0].content, user: req.messages[1].content }) + "\n",
          encoding: "utf8",
          timeout: 90000,
        }),
      );
      content = receipt.raw;
      prompt = receipt.inputTextTokens;
      completion = receipt.outputTextTokens;
    }
    return Response.json({
      choices: [{ message: { content } }],
      usage: { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion },
    });
  });
  try {
    await prisma.enterpriseOrganization.create({
      data: { id: org, slug: org, name: org, partnerType: "SERVICE_SHOP" },
    });
    await prisma.user.create({ data: { id: user } });
    const source = await workflow.registerSource({
      code: org,
      name: "Cognitive integration fixture",
      revision: "1",
      url: "https://example.org",
      license: "test",
      rightsReference: "isolated fixture",
      organizationId: org,
      approvedUses: ["STORE", ...graphUse],
    });
    await workflow.stageAssertions(source.id, [claim], "fixture-author");
    const edge = await prisma.mechanicAssertion.findFirstOrThrow({ where: { sourceId: source.id } });
    assert.ok(!(await forShop()).some((p) => p.assertionIds.includes(edge.id)));
    for (const action of ["APPROVE", "PUBLISH"] as const)
      await workflow.reviewBatch([edge.id], action, "e2e-admin-revoked", "isolated fixture");
    assert.ok((await forShop()).some((p) => p.assertionIds.includes(edge.id)));
    assert.ok(
      !(await cognitivePassages(questions, { channel: "B2B_API", tenant: "other" })).some((p) =>
        p.assertionIds.includes(edge.id),
      ),
    );
    const shop = () => runShopEngineeringInquiry(principal, questions, "local-model", key);
    const owner = () =>
      runConsumerMechanicReasoning({ organizationId: org, actorUserId: user, idempotencyKey: key }, questions);
    assert.equal(await shop(), null);
    process.env.MECHANIC_PROVIDER_ORGANIZATIONS = org;
    // A verified DC relationship settles locally. Keep a separate metered
    // request so both audiences also exercise provider settlement and replay.
    for (const [entry, run, metered] of [
      ["OWNER_INQUIRY", owner, () => runConsumerMechanicReasoning(
        { organizationId: org, actorUserId: user, idempotencyKey: loadedKey }, loaded)],
      ["SANDBOX", shop, () => runShopEngineeringInquiry(principal, loaded, "local-model", loadedKey)],
    ] as const) {
      const completed = await run();
      assert.ok(completed);
      const record = await prisma.enterpriseRecoveryAgentRun.findUniqueOrThrow({ where: { id: completed.runId } });
      const result = JSON.parse(JSON.stringify(record.result));
      assert.equal(result.decision, "REASONED", JSON.stringify(result));
      assert.equal(result.reasoningTrace.executionClass, entry);
      assert.match(result.guidance.title, /24 W/);
      assert.equal(result.reasoningTrace.mode, "VERIFIED_INTERPRETATION");
      assert.equal(record.providerRequests, 0);
      assert.equal(record.totalTokens, 0);
      assert.equal((await run())?.replayed, true);
      const measured = await metered();
      assert.ok(measured);
      const billed = await prisma.enterpriseRecoveryAgentRun.findUniqueOrThrow({ where: { id: measured.runId } });
      const billResult = JSON.parse(JSON.stringify(billed.result));
      assert.equal(billResult.decision,"REASONED", JSON.stringify(billResult));
      assert.equal(billResult.reasoningTrace.executionClass,entry);
      assert.match(billResult.guidance.title,/load is 12\.25 V/);
      assert.match(billResult.guidance.title,/Supply-side loss is 0\.25 V.*return-side loss is 1\.5 V/);
      assert.match(billResult.guidance.title,/Return wiring accounts for the larger loss/);
      assert.equal(billed.providerRequests, 1);
      assert.ok((billed.totalTokens ?? 0)>0);
      assert.equal(billed.totalTokens, (billed.promptTokens ?? 0) + (billed.completionTokens ?? 0));
      assert.equal((await metered())?.replayed, true);
    }
    assert.equal(calls, 2);
    const cause = {
      ...claim,
      subject: "failure:fixture-resistive-return",
      predicate: "CAN_CAUSE",
      object: "symptom:fixture-flickering-lamps",
      statement: "An intermittent shared return can cause flickering lamps.",
      conditions: ["Verified common wiring layout."],
    };
    const check = {
      ...claim,
      subject: cause.subject,
      predicate: "CHECKED_BY",
      object: "check:fixture-path-potential",
      statement: "Compare path potentials with a verified common reference.",
      conditions: ["Use the fitted diagram."],
    };
    await workflow.stageAssertions(source.id, [cause, check], "fixture-author");
    const edgeIds = (
      await prisma.mechanicAssertion.findMany({
        where: { sourceId: source.id, status: "PENDING" },
        select: { id: true },
      })
    ).map((row) => row.id);
    for (const action of ["APPROVE", "PUBLISH"] as const)
      await workflow.reviewBatch(edgeIds, action, "e2e-admin-revoked", "isolated graph traversal fixture");
    const paired = await cognitivePassages(["Intermittent shared return with flickering lamps"], {
      channel: "B2B_API",
      tenant: org,
    });
    assert.deepEqual(
      paired.map((p) => p.relation.predicate),
      ["CAN_CAUSE", "CHECKED_BY"],
    );
    const { applyCognitiveSelection } = await import(
      "../../modules/mechanic-intelligence/domain/cognitive-investigation"
    );
    const linked = applyCognitiveSelection(
      ["What could cause flickering lamps?"],
      { method: "none", calculation: "none", passage: "e0", link: "e0+e1", contradiction: "none", facts: [] },
      paired,
      "SHOP",
    );
    assert.match(linked?.check ?? "", /common reference/);
    const linkedRun = await runShopEngineeringInquiry(principal,
      ["The lamps are flickering and an intermittent shared return is suspected. What could cause this, and what check would distinguish it?"], "local-model", randomUUID());
    const actual = JSON.parse(JSON.stringify(linkedRun?.result ?? {}));
    assert.equal(actual.reasoningTrace?.mode, "ASSOCIATIVE", JSON.stringify(actual));
    assert.deepEqual([...actual.reasoningTrace.knowledge].sort(), [...edgeIds].sort());
    console.log("ASSOCIATIVE_RECEIPT "+JSON.stringify({mode:actual.reasoningTrace.mode,edges:actual.reasoningTrace.retrieved,
      providerCalls:linkedRun?.providerRequests, input:linkedRun?.promptTokens, output:linkedRun?.completionTokens}));
    await workflow.revokeGraphSource(source.id);
    assert.ok(!(await forShop()).some((p) => p.assertionIds.includes(edge.id)));
  } finally {
    await prisma.mechanicAssertion.deleteMany({ where: { source: { organizationId: org } } });
    await prisma.mechanicKnowledgeSource.deleteMany({ where: { organizationId: org } });
    await prisma.enterpriseOrganization.deleteMany({ where: { id: org } });
    await prisma.user.deleteMany({ where: { id: user } });
    await prisma.$disconnect();
  }
});
