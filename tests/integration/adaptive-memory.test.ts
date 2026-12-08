import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getE2eEnvironment } from "../e2e/environment";
import { digest } from "../../modules/mechanic-intelligence/infrastructure/knowledge/contracts";
import { diagnosticSkill } from "../../modules/mechanic-intelligence/domain/diagnostic-skill";

test("PostgreSQL enforces private event retention, evidence authority, scoped access and withdrawal across source revisions", async () => {
  const { databaseUrl } = getE2eEnvironment();
  process.env.DATABASE_URL = databaseUrl;
  process.env.MECHANIC_KNOWLEDGE_GRAPH = "1";
  process.env.KNOWLEDGE_REVIEWER_IDS = "fixture-reviewer,fixture-technician";
  const { prisma } = await import("../../lib/prisma");
  const episode = await import(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/diagnostic-experience"
  );
  const workflow = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const org = randomUUID(),
    consentRef = randomUUID(),
    makeId = randomUUID(),
    modelId = randomUUID(),
    variantId = randomUUID();
  const skill = diagnosticSkill("unequal-vent-temperature")!,
    hypothesis = skill.family.hypotheses[0],
    check = skill.family.checks[0];
  const sourceData = {
    code: org,
    revision: "1",
    name: "Diagnostic memory acceptance test",
    url: "https://example.org",
    license: "fixture only",
    rightsReference: "local test",
    organizationId: org,
    approvedUses: ["STORE", "RECORD_OUTCOMES", "SHARED_LEARNING", "INTERNAL_KNOWLEDGE_REVIEW", "B2B_API"],
  };
  try {
    await prisma.enterpriseOrganization.create({
      data: { id: org, name: org, slug: org, partnerType: "SERVICE_SHOP" },
    });
    await prisma.make.create({ data: { id: makeId, name: makeId, slug: makeId } });
    await prisma.model.create({ data: { id: modelId, makeId, name: modelId, slug: modelId } });
    await prisma.modelVariant.create({ data: { id: variantId, modelId, name: variantId, slug: variantId } });
    const source = await workflow.registerSource(sourceData);
    const revised = await workflow.registerSource({ ...sourceData, revision: "2" });
    const row = {
      familyId: skill.familyId,
      variantId,
      checks: [check.id],
      observations: [hypothesis.supports[0].id],
      hypothesisId: hypothesis.id,
      authorizedUses: ["SHARED_LEARNING", "INTERNAL_KNOWLEDGE_REVIEW", "B2B_API"],
      origin: "TECHNICIAN_CONFIRMED",
      disposition: "SUPPORTED",
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      repairEvent: randomUUID(),
      consentRef,
    };
    const intake = (r: Omit<typeof row, "repairEvent"> & { repairEvent: string }, sourceId = source.id) =>
      episode.recordEpisode(sourceId, org, r, "fixture-technician");
    const batch = (tenant: string | null = org, channel: "B2B_API" | "CONSUMER_DISPLAY" = "B2B_API") =>
      episode.readExperienceBatch(skill.familyId, variantId, tenant, channel);
    await assert.rejects(episode.recordEpisode(source.id, null, row, "actor"), /scope mismatch/);
    const linkedEvent = randomUUID();
    const run = await prisma.enterpriseRecoveryAgentRun.create({data:{
      organizationId:org, idempotencyKey:randomUUID(), inputHash:randomUUID(), input:{}, provider:"FIXTURE",model:"fixture",status:"COMPLETED",
      providerRequests:1,promptTokens:101,completionTokens:22,result:{decision:"REASONED",reasoningTrace:{executionClass:"SANDBOX"}}
    }});
    const linked={...row,repairEvent:linkedEvent,reasoningRunId:run.id,disposition:"UNRESOLVED"};
    await assert.rejects(episode.recordEpisode(source.id,org,linked,"fixture-technician"),/field inquiry/);
    await prisma.enterpriseRecoveryAgentRun.update({where:{id:run.id},data:{result:{decision:"REASONED",reasoningTrace:{executionClass:"PARTNER_INQUIRY",method:"delivery"}}}});
    await assert.rejects(episode.recordEpisode(source.id,org,{...linked,authorizedUses:[]},"fixture-technician"),/Consent/);
    const linkedId=await episode.recordEpisode(source.id,org,linked,"fixture-technician");
    const saved=await prisma.mechanicDiagnosticEpisode.findUniqueOrThrow({where:{id:linkedId}});
    assert.deepEqual(saved.reasoningRecord,{trace:{executionClass:"PARTNER_INQUIRY",method:"delivery"},model:"fixture",providerCalls:1,inputTokens:101,outputTokens:22,latencyMs:null});
    await assert.rejects(episode.recordEpisode(source.id,org,{...linked,repairEvent:randomUUID()},"fixture-technician"));
    const id = await intake(row);
    assert.equal(await intake({ ...row, repairEvent: row.repairEvent.toUpperCase() }), id);
    await assert.rejects(intake({ ...row, disposition: "REJECTED" }), /different evidence/);
    await assert.rejects(intake(row, revised.id), /different evidence/);
    await assert.rejects(episode.reviewEpisode(id, randomUUID(), "fixture-technician"), /independent/);
    await assert.rejects(episode.reviewEpisode(id, randomUUID(), "unauthorized"), /reviewer/);
    assert.equal((await batch()).signals[0].supported, 0);
    const restricted = await intake({ ...row, repairEvent: randomUUID(), authorizedUses: [] });
    await assert.rejects(episode.reviewEpisode(restricted, randomUUID(), "fixture-reviewer"), /independent/);
    const evidence = randomUUID();
    await episode.reviewEpisode(id, evidence, "fixture-reviewer");
    const duplicate = await intake({ ...row, repairEvent: randomUUID() });
    await episode.reviewEpisode(duplicate, evidence, "fixture-reviewer");
    assert.equal((await batch()).signals[0].supported, 1);
    assert.deepEqual(
      (await episode.readExperienceBatch(skill.familyId, variantId, org, "B2B_API", ["unrelated-observation"]))
        .signals,
      [],
    );
    assert.deepEqual((await batch("other")).signals, []);
    assert.deepEqual((await batch(null)).signals, []);
    assert.deepEqual((await batch(org, "CONSUMER_DISPLAY")).signals, []);
    // Use the real graph publisher and scoped retrieval for an approved fixture pathway.
    const { replayAdaptiveCase } = await import("../../modules/mechanic-intelligence/application/adaptive-replay");
    const messages = ["My car has uneven temperatures at the front vents."];
    const base = {
      audience: "SERVICE_SHOP",
      tenant: org,
      identity: {},
      modelId,
      variantId,
      messages,
      candidates: [],
    };
    const { binding } = await replayAdaptiveCase(base);
    const investigation = {
      ...base,
      candidates: [
        {
          binding,
          input: {
            familyId: skill.familyId,
            actor: "TECHNICIAN",
            architecture: skill.family.architectures[0],
            requirements: "CONFIRMED",
            completedChecks: [],
            confirmedPrerequisites: [check.prerequisite],
            findings: [
              {
                id: hypothesis.supports[0].id,
                provenance: "VERIFIED_TEST",
                testConditions: hypothesis.supports[0].requiredTestConditions,
              },
            ],
          },
        },
      ],
    };
    const claim = {
      subject: "family:" + skill.familyId,
      predicate: "VALIDATED_PATHWAY",
      object: "skill:" + skill.digest,
      scope: "variant:" + variantId,
      statement: "Fixture variant review",
      conditions: [],
      locator: "fixture-only",
      competencies: [],
      uses: ["B2B_API"],
    };
    await workflow.stageAssertions(source.id, [claim], "fixture-author");
    const assertion = await prisma.mechanicAssertion.findFirstOrThrow({ where: { sourceId: source.id } });
    assert.notEqual((await replayAdaptiveCase(investigation)).assessment.mode, "REUSE_PATHWAY");
    await workflow.reviewBatch([assertion.id], "APPROVE", "fixture-reviewer", "Reviewed local fixture");
    await workflow.reviewBatch([assertion.id], "PUBLISH", "fixture-reviewer", "Release local fixture");
    assert.equal((await replayAdaptiveCase(investigation)).assessment.mode, "REUSE_PATHWAY");
    assert.notEqual(
      (await replayAdaptiveCase({ ...investigation, audience: "CONSUMER", tenant: null })).assessment.mode,
      "REUSE_PATHWAY",
    );
    assert.notEqual(
      (await replayAdaptiveCase({ ...investigation, tenant: "other" })).assessment.mode,
      "REUSE_PATHWAY",
    );
    const commercial = await workflow.recordKnowledgeReport(
      source.id,
      {
        externalKey: randomUUID(),
        kind: "ENTERPRISE_INQUIRY",
        subject: "operation:parts",
        object: "outcome:sold",
      },
      "reporter",
      org,
    );
    await workflow.verifyReport(commercial.id, "fixture-reviewer");
    await assert.rejects(workflow.stageVerifiedReport(commercial.id, {}, "reviewer"), /Commercial/);
    await prisma.mechanicDiagnosticEpisode.updateMany({
      where: { sourceId: source.id },
      data: { expiresAt: new Date(0) },
    });
    assert.deepEqual((await batch()).signals, []);
    assert.equal((await episode.withdrawEpisodeConsent(revised.id, consentRef)).count, 4);
    await assert.rejects(intake({ ...row, repairEvent: randomUUID() }, revised.id), /withdrawn/);
    await workflow.revokeGraphSource(source.id);
    assert.notEqual((await replayAdaptiveCase(investigation)).assessment.mode, "REUSE_PATHWAY");

    // Separate synthetic training and independently reviewed validation jobs on
    // the existing HVAC family. Withdrawal removes the only validation for
    // one branch and invalidates the strategy on the next authorized read.
    const heldOutConsent = randomUUID();
    const activeConsent = randomUUID();
    try {
      for (const [index, finding] of skill.family.hypotheses.entries()) {
        const diagnosticCheck = skill.family.checks.find(candidate =>
          candidate.distinguishes.length === 1 && candidate.distinguishes.includes(finding.id))!;
        for (const heldOut of [false, false, true]) {
          let repairEvent = randomUUID();
          while ((parseInt(digest(repairEvent).slice(0, 8), 16) % 3 === 0) !== heldOut) repairEvent = randomUUID();
          const event = await intake({
            ...row, repairEvent, hypothesisId: finding.id,
            observations: [finding.supports[0].id],
            checks: [diagnosticCheck.id],
            consentRef: heldOut && index === 0 ? heldOutConsent : activeConsent,
          }, revised.id);
          await episode.reviewEpisode(event, randomUUID(), "fixture-reviewer");
        }
      }
      const candidate = await episode.readExperienceReviewPage(skill.familyId, variantId, org);
      assert.equal(candidate.candidateStrategy?.branches.length, 2);
      assert.deepEqual(candidate.candidateStrategy?.qualification, {
        inductionEvents: 4, independentValidationEvents: 2,
      });
      assert.equal((await episode.readExperienceReviewPage(skill.familyId, variantId, null)).candidateStrategy, undefined);
      assert.equal((await episode.withdrawEpisodeConsent(revised.id, heldOutConsent)).count, 1);
      assert.equal((await episode.readExperienceReviewPage(skill.familyId, variantId, org)).candidateStrategy, undefined);
    } finally {
      await prisma.mechanicWithdrawnConsent.deleteMany({
        where: { digest: digest(["tenant:" + org, heldOutConsent]) },
      });
    }
  } finally {
    await prisma.mechanicWithdrawnConsent.deleteMany({ where: { digest: digest(["tenant:" + org, consentRef]) } });
    await prisma.mechanicDiagnosticEpisode.deleteMany({ where: { contractScope: "tenant:" + org } });
    await prisma.mechanicAssertion.deleteMany({ where: { source: { organizationId: org } } });
    await prisma.mechanicKnowledgeReport.deleteMany({ where: { source: { organizationId: org } } });
    await prisma.mechanicKnowledgeSource.deleteMany({ where: { organizationId: org } });
    await prisma.modelVariant.deleteMany({ where: { id: variantId } });
    await prisma.model.deleteMany({ where: { id: modelId } });
    await prisma.make.deleteMany({ where: { id: makeId } });
    await prisma.enterpriseOrganization.deleteMany({ where: { id: org } });
    await prisma.$disconnect();
  }
});
