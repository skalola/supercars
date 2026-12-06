// Run with a fresh, migrated loopback E2E_DATABASE_URL.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { getE2eEnvironment } from "../../tests/e2e/environment";
import { groundConsumer, type ManualPassage } from "@/modules/mechanic-intelligence/domain/manual-grounding";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";

async function main() {
  const local = getE2eEnvironment();
  Object.assign(process.env, local.env, {MECHANIC_KNOWLEDGE_GRAPH: "1"});
  const panel = readFileSync("examples/mechanic-training/adaptive-implementation/workshop-source-panel.json");
  assert.equal(createHash("sha256").update(panel).digest("hex"), "a1c9f1a2a60b0e705d4f5046fd43d70f51134d56fe8868d1fdd14d57f5ca2097");
  const cases: [string, string | null, string?][] = JSON.parse(panel.toString());
  const { prisma } = await import("@/lib/prisma");
  const { lookupAgentKnowledge, cognitivePassages } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const { registerSource, stageAssertions, revokeGraphSource } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { workshopRelationships, verifyWorkshopRelationships } = await import("@/modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships");
  const records = verifyWorkshopRelationships(readFileSync("data/mechanic-manuals/workshop-relationships-v1.json"));
  const channels = ["CONSUMER_DISPLAY", "B2B_API"] as const;
  function answer(channel: typeof channels[number], inquiry: string, passage: ManualPassage | null) {
    if (channel === "B2B_API") {
      const { result } = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry}, undefined, () => passage);
      return { text: result.explanation, sources: result.sources ?? [] };
    }
    const baseline = replayMechanicConversation([inquiry], {})!.guidance;
    const result = groundConsumer(inquiry, baseline, passage);
    return { text: result.detail, sources: result.sources };
  }
  try {
    assert.equal(await prisma.mechanicKnowledgeSource.count(), 0, "Use an empty disposable graph");
    const first = records[0].row;
    const peer = await registerSource({code:"test-workshop-conflict", revision:"1", organizationId:null,
      name:"Local conflicting fixture", url:"https://example.org", license:"Test only", rightsReference:"Disposable fixture",
      approvedUses:["STORE","INTERNAL_KNOWLEDGE_REVIEW",...first.uses]});
    await stageAssertions(peer.id, [{...first, affirmed:false}], "test-fixture");
    await workshopRelationships(true);
    assert.equal((await prisma.mechanicAssertion.findFirstOrThrow({where:{subject:first.subject, affirmed:true}})).status, "QUARANTINED");
    for (const channel of channels) {
      assert.equal(await lookupAgentKnowledge(cases[0][0], {channel}), null);
      assert.deepEqual(await cognitivePassages([cases[0][0]], {channel}), []);
    }
    await revokeGraphSource(peer.id);
    await workshopRelationships(true);
    await workshopRelationships(true);
    const source = await prisma.mechanicKnowledgeSource.findFirstOrThrow({where:{code:"scd-workshop-relationships"}});
    const published = await prisma.mechanicAssertion.findMany({where:{sourceId:source.id,status:"PUBLISHED"}});
    assert.equal(published.length, 8);
    const subjects = new Map([["compression",first.subject],["shaft", records[1].row.subject],["trim",records[7].row.subject]]);
    for (const channel of channels) {
      let normal = 0, supplied = 0, controls = 0, queries = 0;
      for (const [question, label, required] of cases) {
        const telemetry = {queries:0};
        const retrieved = await lookupAgentKnowledge(question, {channel, telemetry});
        const cognitive = await cognitivePassages([question], {channel});
        queries += telemetry.queries;
        if (!label) {
          assert.ok(!retrieved?.comparisonSubject && !cognitive.some(p => Array.from(subjects.values()).includes(p.relation.subject)));
          controls++;
          continue;
        }
        const row = published.find(r => r.subject === subjects.get(label))!;
        assert.equal(retrieved?.assertionId, row.id);
        assert.equal(cognitive[0]?.assertionIds[0], row.id);
        assert.equal(telemetry.queries, 1);
        // Independent supply arm selects the published passage by the grading label, bypassing search.
        const gold = {heading:row.subject, comparisonSubject:row.subject, text:[row.statement,...row.conditions].join(" "),
          source:{label:source.name, href:row.locator}};
        for (const [index, passage] of [retrieved, gold].entries()) {
          const result = answer(channel, question, passage);
          assert.ok(result.sources.some(s => s.href === row.locator));
          assert.ok(result.text.toLowerCase().includes(required!));
          if (index === 0) normal++; else supplied++;
        }
      }
      console.log(JSON.stringify({channel, normal, supplied, controls, lookupQueries:queries}));
    }
    const firstPublished = published.find(row => row.subject === first.subject)!;
    const originalRow = { where: {id:firstPublished.id} };
    // A machine publication must carry the verifier receipt. Ordinary authors still
    // require an independent reviewer. Neither state can be created accidentally.
    await assert.rejects(prisma.mechanicAssertion.update({...originalRow, data:{reviewNote:null}}), /constraint/);
    await assert.rejects(prisma.mechanicAssertion.update({...originalRow, data:{author:"fixture"}}), /constraint/);
    const restricted = source.approvedUses.filter(use => use !== "B2B_API" && use !== "PROVIDER_CONTEXT");
    await prisma.mechanicKnowledgeSource.update({where:{id:source.id},data:{approvedUses:restricted}});
    assert.equal((await lookupAgentKnowledge(cases[0][0], {channel:"CONSUMER_DISPLAY"}))?.assertionId, firstPublished.id);
    assert.equal(await lookupAgentKnowledge(cases[0][0], {channel:"B2B_API"}), null);
    for (const channel of channels) assert.deepEqual(await cognitivePassages([cases[0][0]], {channel}), []);
    await revokeGraphSource(source.id);
    for (const channel of channels) {
      for (const [question, label] of cases.filter(c => c[1])) {
        assert.equal(await lookupAgentKnowledge(question, {channel}), null);
        assert.deepEqual(await cognitivePassages([question], {channel}), []);
        assert.ok(!answer(channel,question,null).sources.some(s => published.some(r => r.subject === subjects.get(label!) && r.locator === s.href)));
      }
    }
    await assert.rejects(workshopRelationships(true), /rights/);
    console.log("Verified publication, conflict quarantine, idempotent import and withdrawal.");
  } finally { await prisma.$disconnect(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
