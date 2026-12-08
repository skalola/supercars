import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { getE2eEnvironment } from "../e2e/environment";

test("objective retrieval returns authorized conceptual and conditional causal receipts", async () => {
  Object.assign(process.env, getE2eEnvironment().env, { MECHANIC_KNOWLEDGE_GRAPH: "1" });
  const { prisma } = await import("../../lib/prisma");
  const { civilianPrinciples } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles");
  const { retrieveObjectiveEvidence } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/objective-evidence");
  const { registerSource, revokeGraphSource } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const id = randomUUID();
  const owner = { channel: "CONSUMER_DISPLAY" } as const;
  const shop = { channel: "B2B_API", tenant: id, variantId: id } as const;
  const receipts: unknown[] = [];
  const ask = (text: string, context: Parameters<typeof retrieveObjectiveEvidence>[1]) =>
    retrieveObjectiveEvidence({ turns: [text], objective: { id: "s0", text, turn: 0, start: 0 } }, context);
  try {
    await civilianPrinciples(true);
    const question = "How does the cabin cooling coil draw heat from incoming air and remove moisture?";
    const concept = await ask(question, owner);
    assert.equal(concept.status, "SUPPORTED");
    assert.deepEqual(concept.evidence[0].coveredResults, ["cabin-air-heat-transfer", "moisture-condensation"]);
    assert.equal(concept.evidence[0].sourceCode, "scd-civilian-principles");
    assert.equal(concept.evidence[0].sourceRevision, "1");
    receipts.push(concept);
    const repeated = await retrieveObjectiveEvidence({
      turns: [question], objective: { id: "s0", text: question, turn: 0, start: 0 },
      previouslySeen: concept.evidence,
    }, owner);
    assert.deepEqual(repeated, { status: "UNRESOLVED", reason: "ALREADY_RETRIEVED", objectiveId: "s0" });
    const followUp = "How does a refrigerant compressor elevate vapor pressure?";
    const next = await retrieveObjectiveEvidence({
      turns: [question, followUp], objective: { id: "s1", text: followUp, turn: 1, start: 0 },
      previouslySeen: concept.evidence,
    }, owner);
    assert.equal(next.status, "SUPPORTED");
    assert.deepEqual(next.evidence[0].coveredResults, ["refrigerant-pressure-rise"]);
    receipts.push(next);
    const fragment = "How does the evaporator absorb heat?";
    const compound = await retrieveObjectiveEvidence({
      turns: [fragment + " How does the control unit set the compressor speed?"],
      objective: { id: "s0", text: fragment, turn: 0, start: 0 },
    }, owner);
    assert.equal(compound.status, "UNRESOLVED");
    const forged = await retrieveObjectiveEvidence({
      turns: ["How does a blower motor fail?"], objective: { id: "s0", text: question, turn: 0, start: 0 },
    }, owner);
    assert.deepEqual(forged, { status: "UNRESOLVED", reason: "UNBOUND_OBJECTIVE", objectiveId: "s0" });
    const observation = "The vents are cold.";
    const reportOnly = await retrieveObjectiveEvidence({
      turns: [observation + " " + question],
      objective: { id: "s0", text: observation, turn: 0, start: 0 },
    }, owner);
    assert.equal(reportOnly.status, "UNRESOLVED");
    const reference = await retrieveObjectiveEvidence({
      turns: ["Reference: " + question + "\nWhich part is failing?"],
      objective: { id: "s0", text: question, turn: 0, start: "Reference: ".length },
    }, owner);
    assert.deepEqual(reference, { status: "UNRESOLVED", reason: "UNBOUND_OBJECTIVE", objectiveId: "s0" });

    await prisma.enterpriseOrganization.create({ data: { id, slug: id, name: "Objective evidence fixture", partnerType: "SERVICE_SHOP" } });
    const uses = ["B2B_API", "PROVIDER_CONTEXT"];
    const source = await registerSource({
      code: id, revision: "fixture-r1", organizationId: id, name: "Scoped causal graph test fixture",
      url: "https://example.invalid/causal-evidence", license: "Synthetic test",
      rightsReference: "Disposable database fixture", approvedUses: ["STORE", ...uses],
    });
    const claim = {
      sourceId: source.id, subject: "failure:resistive-return", scope: "variant:" + id,
      author: "fixture:author", reviewer: "fixture:reviewer", reviewedAt: new Date(),
      status: "PUBLISHED", publishedAt: new Date(), uses, locator: source.url, competencies: [],
    };
    const cause = await prisma.mechanicAssertion.create({ data: {
      ...claim, predicate: "CAN_CAUSE", object: "symptom:flickering-lamps", digest: randomUUID(),
      statement: "An intermittent resistive return can cause flickering lamps.",
      conditions: ["The lamps share the affected return under load."],
    } });
    const check = await prisma.mechanicAssertion.create({ data: {
      ...claim, predicate: "CHECKED_BY", object: "check:return-path-potential", digest: randomUUID(),
      statement: "Compare the loaded return-path potential with the reference at the affected lamps.",
      conditions: ["Use the applicable electrical diagram and operating load."],
    } });
    const inquiry = "What might cause flickering lamps?";
    const causal = await ask(inquiry, shop);
    assert.equal(causal.status, "CONDITIONAL");
    const finding = causal.evidence[0];
    assert.equal(finding.assertionId, cause.id);
    assert.deepEqual(finding.coveredResults, ["possible-cause:symptom:flickering-lamps"]);
    assert.deepEqual(finding.conditions, cause.conditions);
    assert.equal(finding.distinguishingCheck?.assertionId, check.id);
    assert.equal(finding.distinguishingCheck?.sourceRevision, source.revision);
    receipts.push(causal);
    assert.equal((await ask("Could a resistive return cause flickering lamps?", shop)).status, "CONDITIONAL");
    for (const negative of [
      "Could an alternator fault cause flickering lamps?",
      "What could cause flickering lamps and a silent starter?",
      "Do flickering lamps prove the return failed?",
      "What might cause flickering gauges?",
    ]) assert.equal((await ask(negative, shop)).status, "UNRESOLVED", negative);
    assert.equal((await ask(inquiry, { channel: "B2B_API", tenant: id })).status, "UNRESOLVED");
    assert.equal((await ask(inquiry, { ...shop, tenant: randomUUID() })).status, "UNRESOLVED");
    assert.equal((await ask(inquiry, owner)).status, "UNRESOLVED");
    await prisma.mechanicKnowledgeSource.update({
      where: { id: source.id }, data: { approvedUses: ["STORE", "B2B_API"] },
    });
    assert.equal((await ask(inquiry, shop)).status, "UNRESOLVED");
    await revokeGraphSource(source.id);
    assert.equal((await ask(inquiry, shop)).status, "UNRESOLVED");
    console.log(JSON.stringify(receipts));
  } finally {
    await prisma.mechanicAssertion.deleteMany({ where: { source: { organizationId: id } } });
    await prisma.mechanicKnowledgeSource.deleteMany({ where: { organizationId: id } });
    await prisma.enterpriseOrganization.deleteMany({ where: { id } });
    await prisma.$disconnect();
  }
});
