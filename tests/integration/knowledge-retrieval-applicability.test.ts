import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { getE2eEnvironment } from "../e2e/environment";

test("published graph retrieves applicable workshop principles and rejects competing scopes", async () => {
  Object.assign(process.env, getE2eEnvironment().env, { MECHANIC_KNOWLEDGE_GRAPH: "1" });
  const { prisma } = await import("../../lib/prisma");
  const { civilianPrinciples } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles");
  const { workshopRelationships } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships");
  const { cognitivePassages, lookupAgentKnowledge } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const { prepareSharedInquiry } = await import("../../lib/mechanic-assistant/prepare-shared-inquiry");
  const { registerSource, revokeGraphSource } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const consumer = { channel: "CONSUMER_DISPLAY" } as const;
  const shop = { channel: "B2B_API" } as const;
  const id = randomUUID();
  const grants = [consumer.channel, shop.channel, "PROVIDER_CONTEXT"];
  const receipts: unknown[] = [];
  try {
    await civilianPrinciples(true);
    await workshopRelationships(true);
    const cases = [
      { subject: "coolant-thermostat", queries: [
        "Why does a thermostat vary coolant flow through a radiator?",
        "How can a thermostat regulate radiator coolant circulation?",
        "Why would a thermostat control coolant flow to the radiator?",
      ] },
      { subject: "refrigerant-compressor", queries: [
        "How does an air conditioner compressor raise refrigerant vapor pressure from suction to discharge?",
        "Why does a refrigerant compressor increase discharge vapor pressure?",
      ] },
      { subject: "evaporator", queries: [
        "How does an evaporator absorb heat from air entering the passenger compartment?",
        "Why does the air conditioner evaporator remove moisture from cabin air?",
      ] },
    ];
    for (const { subject, queries } of cases) {
      for (const query of queries) {
        const displayed = await lookupAgentKnowledge(query, consumer);
        assert.equal(displayed?.heading, subject.replaceAll("-", " "), query);
        const trial = await prepareSharedInquiry([query], "SERVICE_SHOP");
        const hit = (trial.input?.passages ?? []).find(passage => passage.relation?.subject === "principle:" + subject);
        assert.equal(hit?.sourceRevision, "1", query);
        assert.ok(hit.source?.href.startsWith("https://"), query);
        receipts.push({ query, subject, revision: hit.sourceRevision, assertionId: hit.assertionIds?.[0] });
      }
    }

    const diagnosticControls = [
      ["series-voltage-balance", "How do voltage drops relate to the applied voltage in one complete series circuit?"],
      ["hydraulic-piston-travel", "How does fluid transmit motion between equal-area pistons in an ideal closed hydraulic circuit?"],
      ["air-shock-extension", "Why does increasing pressure extend an air-assisted shock?"],
    ];
    for (const [subject, query] of diagnosticControls) {
      const evidence = await cognitivePassages([query], shop);
      const hit = evidence.find(passage => passage.relation.subject === "principle:" + subject);
      assert.ok(hit, query);
      assert.ok(hit.source.href.startsWith("https://"), query);
      receipts.push({ query, subject, revision: hit.sourceRevision, assertionId: hit.assertionIds[0] });
    }

    for (const query of [
      "How does an oil cooler thermostat regulate the radiator coolant flow?",
      "Why does the coolant thermostat regulate the radiator rather than the fan switch?",
      "Can the thermostat alone prove the cause of my radiator overheating?",
    ]) {
      const evidence = await cognitivePassages([query], shop);
      assert.ok(evidence.every(passage => passage.relation.subject !== "principle:coolant-thermostat"), query);
    }

    await prisma.enterpriseOrganization.create({ data: { id, slug: id, name: "Graph applicability fixture", partnerType: "SERVICE_SHOP" } });
    const source = await registerSource({
      code: id, name: "Scoped applicability fixture", revision: "1", organizationId: id,
      url: "https://example.invalid/scope-fixture", license: "Synthetic test", rightsReference: "Disposable database fixture",
      approvedUses: ["STORE", ...grants],
    });
    const scope = `variant:${id}`;
    const edge = await prisma.mechanicAssertion.create({data: {
      sourceId: source.id, subject: "component:isolated-test-impeller", predicate: "PERFORMS", object: "function:redirecting-flush-fluid",
      scope, statement: "A test impeller redirects flushing fluid into the inspection return.", locator: source.url,
      uses: grants, conditions: [], competencies: [], digest: id, status: "PUBLISHED",
      author: "fixture:writer", reviewer: "fixture:reviewer", reviewedAt: new Date(), publishedAt: new Date(),
    }});
    const query = "How is flushing fluid redirected by the test impeller?";
    const matches = async (context: Parameters<typeof cognitivePassages>[1], turns = [query]) =>
      (await cognitivePassages(turns, context)).some(passage => passage.assertionIds.includes(edge.id));
    const applicable = { ...shop, tenant: id, variantId: id };
    assert.equal(await matches(applicable), true);
    assert.equal(await matches({ ...shop, tenant: id }), false);
    assert.equal(await matches({ ...shop, tenant: randomUUID(), variantId: id }), false);
    assert.equal(await matches({ ...consumer, tenant: id, variantId: id }), false);
    assert.equal(await matches(applicable, [query, "How does the alternator rotor create a magnetic field?"]), false);
    const restrictedVariant = randomUUID();
    const restricted = await prisma.mechanicAssertion.create({ data: {
      ...edge, id: randomUUID(), digest: randomUUID(), scope: `variant:${restrictedVariant}`,
      uses: [...grants, "NONCOMMERCIAL_EVALUATION"],
    } });
    const restrictedHits = await cognitivePassages([query], { ...applicable, variantId: restrictedVariant });
    assert.equal(restrictedHits.some(hit => hit.assertionIds.includes(restricted.id)), false);
    // A conflicting imported rights row cannot reach provider context.
    await prisma.mechanicKnowledgeSource.update({ where: { id: source.id },
      data: { approvedUses: { push: "NONCOMMERCIAL_EVALUATION" } } });
    assert.equal(await matches(applicable), false);
    await prisma.mechanicKnowledgeSource.update({ where: { id: source.id },
      data: { approvedUses: [...source.approvedUses] } });
    assert.equal(await matches(applicable), true);
    await revokeGraphSource(source.id);
    assert.equal(await matches(applicable), false);
    receipts.push({ scope, body: "Scoped source returned only for its authorized tenant and variant before withdrawal." });
    console.log(JSON.stringify(receipts));
  } finally {
    await prisma.mechanicAssertion.deleteMany({ where: { source: { organizationId: id } } });
    await prisma.mechanicKnowledgeSource.deleteMany({ where: { organizationId: id } });
    await prisma.enterpriseOrganization.deleteMany({ where: { id } });
    await prisma.$disconnect();
  }
});
