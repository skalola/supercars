// Run against a fresh disposable loopback database. The arguments are the two pinned NASA HTML snapshots.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getE2eEnvironment } from "../../tests/e2e/environment";

async function main() {
  Object.assign(process.env, getE2eEnvironment().env, {
    MECHANIC_EXECUTABLE_KNOWLEDGE: "1",
    MECHANIC_KNOWLEDGE_GRAPH: "1",
    MECHANIC_PROCEDURAL_REUSE: "0",
  });
  const { prisma } = await import("../../lib/prisma");
  const { executableRegistry, publishPhysicalSource } = await import(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/executable-relationships"
  );
  const { physicalSources } = await import(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/verified-physical-sources"
  );
  const { cognitivePassages } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const { revokeGraphSource } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { prepareSharedInquiry } = await import("../../lib/mechanic-assistant/prepare-shared-inquiry");
  const { evaluateMechanicReasoningTrial } = await import("../../lib/mechanic-assistant/evaluate-provider-trial");
  const cases = [
    { source: 0, question: "In an oil cooler passage, the uniform normal speed is 2 m/s across 4 cm². Calculate the flow rate in mL/s.", expected: 800, unit: "mL/s" },
    { source: 0, question: "Across a filtration test duct with 2 cm² open area, the uniform normal speed is 3 m/s. Calculate the flow rate in mL/s.", expected: 600, unit: "mL/s" },
    { source: 1, question: "A bearing press uses a constant aligned force of 200 N through 30 mm. Calculate the energy transferred in J.", expected: 6, unit: "J" },
    { source: 1, question: "A test carriage moves 0.4 m under a constant force along the displacement of 125 N. Calculate the energy transferred in J.", expected: 50, unit: "J" },
  ];
  const sourceIds: string[] = [];
  const receipts: unknown[] = [];
  const reserve = async () => { throw Error("Lifecycle controls do not use a provider"); };

  async function observe(stage: string, active: boolean) {
    for (const [audience, channel] of [["CONSUMER", "CONSUMER_DISPLAY"], ["SERVICE_SHOP", "B2B_API"]] as const) {
      const registry = await executableRegistry(channel);
      for (const control of cases) {
        const definition = physicalSources[control.source];
        const retrieved = registry.some(relation => relation.id === definition.record.id);
        const trial = await prepareSharedInquiry([control.question], audience);
        const result = await evaluateMechanicReasoningTrial(trial, { reserve });
        const trace = "trace" in result ? result.trace : undefined;
        const calculations = trace && "calculations" in trace ? trace.calculations : [];
        const applied = Array.isArray(calculations) && calculations.some(calculation =>
          "relationships" in calculation && calculation.relationships?.includes(definition.record.id) &&
          "unit" in calculation && calculation.unit === control.unit &&
          "value" in calculation && typeof calculation.value === "number" &&
          Math.abs(calculation.value - control.expected) < 1e-8);

        receipts.push({ stage, audience, source: definition.code, retrieved, applied, title: result.guidance.title, trace });
        assert.equal(retrieved, active, control.question);
        assert.equal(applied, active, control.question);
      }
    }
  }

  try {
    await observe("before", false);
    for (const [i, source] of physicalSources.entries()) {
      await assert.rejects(publishPhysicalSource(source.code, Buffer.from("incorrect bytes"), 1), /snapshot/);
      sourceIds.push((await publishPhysicalSource(source.code, readFileSync(process.argv[i + 2]), 1)).sourceId);
    }
    await observe("published", true);
    const telemetry = { queries: 0 };
    const iterative = await cognitivePassages(["Can you explain that further?"], {
      channel: "CONSUMER_DISPLAY",
      telemetry,
      unresolvedObjective: ["volumetric flow", "normal speed"],
    });
    assert.equal(iterative[0]?.relation.subject, "principle:section-volume-flow");
    assert.equal(telemetry.queries, 2);
    receipts.push({ stage: "iterative", queries: telemetry.queries, retrieved: iterative.map(result => result.relation) });
    const rejectedPremise = cases[0].question.replace("uniform normal speed", "peak normal speed");
    const negative = await evaluateMechanicReasoningTrial(await prepareSharedInquiry([rejectedPremise], "CONSUMER"), { reserve });
    assert.ok("trace" in negative && negative.trace && "status" in negative.trace);
    assert.notEqual(negative.trace.status, "VALIDATED");
    receipts.push({ stage: "inapplicable", title: negative.guidance.title, trace: negative.trace });
    for (const [i, source] of physicalSources.entries()) {
      const publication = await publishPhysicalSource(source.code, readFileSync(process.argv[i + 2]), 2);
      sourceIds.push(publication.sourceId);
    }
    await observe("revised", true);
    for (const id of sourceIds.slice(2)) await revokeGraphSource(id);
    await observe("withdrawn", false);
    for (const [i, source] of physicalSources.entries()) {
      await assert.rejects(publishPhysicalSource(source.code, readFileSync(process.argv[i + 2]), 2), /rights/);
      await publishPhysicalSource(source.code, readFileSync(process.argv[i + 2]), 1, "ROLLBACK");
    }
    await observe("rollback", true);
  } finally {
    console.log(JSON.stringify(receipts, null, 2));
    await prisma.$disconnect();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
