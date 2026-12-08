import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { randomBytes, randomUUID } from "node:crypto";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { fixtureDatabase, PASSWORD, USERS } from "./fixtures";
import { getE2eEnvironment } from "./environment";

const localModule = createRequire(__filename);

test("reviewed knowledge reaches the consumer browser and authenticated partner API with source and tenant restrictions", async ({
  page,
  request,
}) => {
  test.skip(process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1", "Run with the Knowledge Studio rollout enabled.");
  test.setTimeout(120000);
  const { databaseUrl } = getE2eEnvironment();
  process.env.DATABASE_URL = databaseUrl;
  process.env.KNOWLEDGE_REVIEWER_IDS = "fixture-reviewer";
  const { registerSource, stageAssertions, reviewBatch } = localModule(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/workflow",
  ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { lookupAgentKnowledge } = localModule(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval",
  ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const db = fixtureDatabase(),
    org = randomUUID(),
    keyId = randomBytes(10).toString("hex"),
    secret = randomBytes(24).toString("hex");
  const sourceData = {
    code: "fixture-" + org,
    revision: "1",
    name: "Local engineering fixture",
    url: "https://example.org/engineering",
    license: "Local test fixture",
    rightsReference: "Test only",
    organizationId: null,
    approvedUses: ["STORE", "INTERNAL_KNOWLEDGE_REVIEW", "B2B_API", "CONSUMER_DISPLAY"],
  };
  const source = await registerSource(sourceData);
  const claim = {
    subject: "principle:torsion-spring",
    predicate: "PRODUCES",
    object: "quantity:elastic-torque",
    scope: "general",
    statement: "A torsion spring stores elastic energy when twisted.",
    uses: ["B2B_API", "CONSUMER_DISPLAY"],
    locator: "Fixture section 1",
    conditions: [],
    competencies: [],
  };
  const inquiry = "What is the purpose of a torsion spring?";
  try {
    expect((await stageAssertions(source.id, [claim, claim], "fixture-author")).count).toBe(1);
    expect(await lookupAgentKnowledge(inquiry, { channel: "CONSUMER_DISPLAY" })).toBeNull();
    const row = await db.mechanicAssertion.findFirstOrThrow({ where: { sourceId: source.id } });
    await expect(reviewBatch([row.id], "APPROVE", "fixture-author", "Self-review")).rejects.toThrow();
    await reviewBatch([row.id], "APPROVE", "fixture-reviewer", "Local workflow test");
    expect(await lookupAgentKnowledge(inquiry, { channel: "B2B_API" })).toBeNull();
    await reviewBatch([row.id], "PUBLISH", "fixture-reviewer", "Exercise local retrieval");
    expect(await lookupAgentKnowledge(inquiry, { channel: "B2B_API", provider: true })).toBeNull();
    await page.goto("/mechanic");
    const prompt = page.getByRole("textbox", { name: "What’s happening with your car?" });
    await prompt.fill(inquiry);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText(claim.statement, { exact: false })).toBeVisible();

    await db.enterpriseOrganization.create({
      data: { id: org, slug: org, name: "Local Knowledge Studio test", partnerType: "SERVICE_SHOP" },
    });
    const common = { organizationId: org, environment: "live", operation: "mechanic.evaluate" };
    await db.enterpriseEntitlement.create({ data: { ...common, startsAt: new Date(0) } });
    await db.enterpriseQuotaPolicy.create({ data: { ...common, windowSeconds: 3600, requestLimit: 10 } });
    await db.enterpriseApiCredential.create({
      data: {
        organizationId: org,
        environment: "live",
        status: "ACTIVE",
        name: "Local live-contract test",
        keyId,
        secretHash: hashEnterpriseApiSecret(secret),
        scopes: ["mechanic:read"],
        manufacturerSlugs: ["ferrari"],
      },
    });
    const tenantSource = await registerSource({ ...sourceData, code: "tenant-" + org, organizationId: org });
    const inspection = {
      ...claim,
      subject: "symptom:intermittent-spring-noise",
      predicate: "CHECKED_BY",
      object: "check:inspect-spring-seat",
      statement: "Check spring seating against the applicable service information.",
      uses: ["B2B_API"],
    };
    await stageAssertions(tenantSource.id, [inspection], "fixture-author");
    const check = await db.mechanicAssertion.findFirstOrThrow({ where: { sourceId: tenantSource.id } });
    await reviewBatch([check.id], "APPROVE", "fixture-reviewer", "Local partner check");
    await reviewBatch([check.id], "PUBLISH", "fixture-reviewer", "Local partner API");
    const data = {
      product: "MECHANIC",
      vehicle: { mode: "MODEL", make: "Ferrari", model: "F40", year: 1990 },
      symptoms: [
        {
          code: "intermittent-spring-noise",
          description: "Spring noise",
          reportedBy: "TECHNICIAN",
          observedAt: null,
          mileage: null,
        },
      ],
    };
    const endpoint = "/api/v1/intelligence/evaluate",
      headers = { Authorization: `Bearer scd_live.${keyId}.${secret}` };
    expect((await request.post(endpoint, { data })).status()).toBe(401);
    const response = await request.post(endpoint, { data, headers });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      data: { codes: ["BENCHMARK_GATE_NOT_MET"], recommendations: [] },
    });
    const { reviewedInspections } = localModule(
      "../../modules/mechanic-intelligence/infrastructure/knowledge/commercial",
    ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/commercial");
    const candidate = {
      makeId: "e2e-ferrari",
      makeName: "Ferrari",
      makeSlug: "ferrari",
      modelId: "e2e-f40",
      modelName: "F40",
      modelSlug: "f40",
      year: 1990,
      variant: null,
      match: "EXACT" as const,
    };
    expect(
      (await reviewedInspections(candidate, [{ ...data.symptoms[0], reportedBy: "TECHNICIAN" }], org))
        .recommendations[0].evidenceIds,
    ).toEqual([check.id]);
    const testKey = randomBytes(10).toString("hex");
    const pilot = { organizationId: org, environment: "test", operation: "mechanic.engineering.review" };
    await db.enterpriseEntitlement.create({ data: { ...pilot, startsAt: new Date(0) } });
    await db.enterpriseQuotaPolicy.create({ data: { ...pilot, windowSeconds: 3600, requestLimit: 10 } });
    await db.model.upsert({
      where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } },
      create: { id: "e2e-service-f430", makeId: "e2e-ferrari", slug: "f430", name: "F430" },
      update: {},
    });
    await db.enterpriseApiCredential.create({
      data: {
        organizationId: org,
        environment: "test",
        status: "ACTIVE",
        name: "Pilot test",
        keyId: testKey,
        secretHash: hashEnterpriseApiSecret(secret),
        scopes: ["mechanic:read"],
        manufacturerSlugs: ["ferrari"],
      },
    });
    const pilotReply = await request.post(endpoint, {
      headers: { Authorization: `Bearer scd_test.${testKey}.${secret}` },
      data: {
        product: "MECHANIC",
        vehicle: { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 },
        input: { mode: "ENGINEERING_INQUIRY", inquiry },
      },
    });
    expect(await pilotReply.json()).toMatchObject({
      data: { result: { explanation: claim.statement, disposition: "ANSWERED" } },
    });
    const { adjacentPublished } = localModule(
      "../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval",
    ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
    expect(
      await adjacentPublished([inspection.subject], ["CHECKED_BY"], { channel: "B2B_API", tenant: "other" }),
    ).toEqual([]);
    await db.mechanicKnowledgeSource.update({ where: { id: tenantSource.id }, data: { active: false } });
    expect((await (await request.post(endpoint, { data, headers })).json()).data.recommendations).toEqual([]);
    expect(
      (await reviewedInspections(candidate, [{ ...data.symptoms[0], reportedBy: "TECHNICIAN" }], org))
        .recommendations,
    ).toEqual([]);
    await expect(page.goto("/admin/knowledge").then(() => page.url())).resolves.toContain("/login");
    await page.goto("/login?returnTo=%2Fadmin%2Fknowledge");
    await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.revokedAdmin.email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Knowledge Studio" })).toBeVisible();
    const draft = { ...claim, object: "quantity:test-deflection", statement: "Local review workflow sample." };
    await stageAssertions(source.id, [draft], "fixture-author");
    for (const [status, label] of [
      ["PENDING", "Approve selected"],
      ["APPROVED", "Publish selected"],
    ]) {
      await page.goto("/admin/knowledge?status=" + status + "&source=" + source.id);
      await page.getByRole("checkbox", { name: draft.statement, exact: true }).check();
      await page.getByLabel("Review reason").fill("Isolated workflow verification");
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(page.getByRole("status")).toHaveText("Updated 1 selected assertions.");
    }
    expect(
      await db.mechanicAssertion.count({
        where: {
          sourceId: source.id,
          statement: draft.statement,
          status: "PUBLISHED",
          reviewer: USERS.revokedAdmin.id,
        },
      }),
    ).toBe(1);
  } finally {
    const sourceIds = (
      await db.mechanicKnowledgeSource.findMany({
        where: { code: { in: [sourceData.code, "tenant-" + org] } },
        select: { id: true },
      })
    ).map((s) => s.id);
    await db.mechanicAssertion.deleteMany({ where: { sourceId: { in: sourceIds } } });
    await db.mechanicKnowledgeSource.deleteMany({ where: { id: { in: sourceIds } } });
    await db.enterpriseOrganization.deleteMany({ where: { id: org } });
    await db.$disconnect();
  }
});

test("assertion revisions, opposing evidence and outcome permissions survive retries", async () => {
  test.skip(process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1", "Graph rollout must be enabled.");
  process.env.DATABASE_URL = getE2eEnvironment().databaseUrl;
  process.env.KNOWLEDGE_REVIEWER_IDS = "fixture-reviewer";
  const workflow = localModule(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/workflow",
  ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { importExtraction, registerExcerpt } = localModule(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/extraction",
  ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/extraction");
  const db = fixtureDatabase();
  const source = await workflow.registerSource({
    code: "workflow-" + randomUUID(),
    revision: "1",
    name: "Local workflow verification",
    url: "https://example.org/test",
    license: "Local testing",
    rightsReference: "Fixture only",
    organizationId: null,
    approvedUses: ["STORE", "INTERNAL_KNOWLEDGE_REVIEW", "RECORD_OUTCOMES", "SHARED_LEARNING", "AI_EXTRACTION"],
  });
  const claim = {
    subject: "principle:test-power",
    predicate: "PRODUCES",
    object: "quantity:test-power",
    scope: "general",
    statement: "The local fixture relates the observed quantities.",
    uses: ["INTERNAL_KNOWLEDGE_REVIEW"],
    locator: "Fixture",
    conditions: [],
    competencies: [],
  };
  try {
    await expect(
      workflow.stageAssertions(source.id, [{ ...claim, uses: ["B2B_API"] }], "fixture-author"),
    ).rejects.toThrow();
    await workflow.stageAssertions(source.id, [claim, { ...claim, affirmed: false }], "fixture-author");
    const [yes, no] = await db.mechanicAssertion.findMany({
      where: { sourceId: source.id },
      orderBy: { affirmed: "desc" },
    });
    await expect(workflow.reviewBatch([yes.id], "APPROVE", "fixture-reviewer", "Review")).rejects.toThrow(
      /opposing/,
    );
    await workflow.reviewBatch([no.id], "REJECT", "fixture-reviewer", "Unsupported");
    await workflow.reviewBatch([yes.id], "APPROVE", "fixture-reviewer", "Reviewed");
    await workflow.reviewBatch([yes.id], "PUBLISH", "fixture-reviewer", "Reviewed");
    const second = await workflow.reviseAssertion(
      yes.id,
      { ...claim, statement: "Corrected local fixture relationship." },
      "fixture-editor",
    );
    await workflow.reviewBatch([second.id], "REJECT", "fixture-reviewer", "Requires source detail");
    const third = await workflow.reviseAssertion(
      second.id,
      { ...claim, statement: "The local fixture includes the source detail." },
      "fixture-editor",
    );
    await workflow.reviewBatch([third.id], "APPROVE", "fixture-reviewer", "Checked");
    await workflow.reviewBatch([third.id], "PUBLISH", "fixture-reviewer", "Release");
    expect(
      (await db.mechanicAssertion.findMany({ where: { sourceId: source.id, status: "PUBLISHED" } })).map(
        (c) => c.id,
      ),
    ).toEqual([third.id]);
    await registerExcerpt(source.id, {
      key: "fixture",
      statement: claim.statement,
      locator: "Fixture",
      condition: "",
      limitation: "",
    });
    await expect(
      importExtraction(
        source.id,
        "fixture",
        {
          claims: [
            {
              subject: claim.subject,
              object: claim.object,
              predicate: claim.predicate,
              quote: "A sentence absent from the original.",
            },
          ],
        },
        "fixture-model",
      ),
    ).rejects.toThrow(/quotation/);
    const outcome = {
      externalKey: randomUUID(),
      kind: "OBSERVATION",
      subject: "family:cold-start-cylinder-misfire",
      object: "check:fixture-inspection",
    };
    await expect(workflow.recordKnowledgeReport(source.id, outcome, "observer", "other")).rejects.toThrow(/scope/);
    const report = await workflow.recordKnowledgeReport(source.id, outcome, "observer", null);
    expect((await workflow.recordKnowledgeReport(source.id, outcome, "observer", null)).id).toBe(report.id);
    const proposal = { ...claim, subject: outcome.subject, predicate: "CHECKED_BY", object: outcome.object };
    await expect(workflow.stageVerifiedReport(report.id, proposal, "author")).rejects.toThrow(/verified/);
    await workflow.verifyReport(report.id, "fixture-reviewer");
    await workflow.stageVerifiedReport(report.id, proposal, "author");
    expect(
      await db.mechanicAssertion.count({
        where: { sourceId: source.id, status: "PENDING", locator: "Verified outcome " + report.id },
      }),
    ).toBe(1);
  } finally {
    await db.mechanicAssertion.deleteMany({ where: { sourceId: source.id } });
    await db.mechanicEducationalPrinciple.deleteMany({ where: { sourceId: source.id } });
    await db.mechanicKnowledgeReport.deleteMany({ where: { sourceId: source.id } });
    await db.mechanicKnowledgeSource.delete({ where: { id: source.id } });
    await db.$disconnect();
  }
});

test("operation parts follow documented supersession and verify each catalog product", async ({ request }) => {
  test.skip(process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1", "Graph rollout must be enabled.");
  process.env.DATABASE_URL = getE2eEnvironment().databaseUrl;
  process.env.KNOWLEDGE_REVIEWER_IDS = "fixture-reviewer";
  const { registerSource, stageAssertions, reviewBatch } = localModule(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/workflow",
  ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const db = fixtureDatabase(),
    org = randomUUID(),
    secret = randomBytes(24).toString("hex"),
    keyId = randomBytes(10).toString("hex");
  const parts = [randomUUID(), randomUUID(), randomUUID()];
  try {
    await db.enterpriseOrganization.create({
      data: { id: org, slug: org, name: "Local catalog partner", partnerType: "PARTS_MANUFACTURER" },
    });
    const common = { organizationId: org, environment: "live", operation: "fitment.evaluate" };
    await db.enterpriseEntitlement.create({ data: { ...common, startsAt: new Date(0) } });
    await db.enterpriseQuotaPolicy.create({ data: { ...common, windowSeconds: 3600, requestLimit: 10 } });
    await db.enterpriseApiCredential.create({
      data: {
        organizationId: org,
        environment: "live",
        status: "ACTIVE",
        name: "Local catalog test",
        keyId,
        secretHash: hashEnterpriseApiSecret(secret),
        scopes: ["fitment:evaluate", "parts:read"],
        manufacturerSlugs: ["ferrari"],
      },
    });
    await db.partCategory.create({ data: { id: org, name: "Local fixture", slug: org } });
    await db.partBrand.create({ data: { id: org, name: "Local fixture", slug: org } });
    for (const [i, id] of parts.entries()) {
      await db.performancePart.create({
        data: {
          id,
          brandId: org,
          categoryId: org,
          name: "Fixture product " + i,
          slug: id,
          status: "ACTIVE",
          sourceConfidence: "SOURCE_VERIFIED",
          sourceUrl: "https://example.org/catalog",
          sourceName: "Fixture catalog",
          compatibility: {
            create: { makeId: "e2e-ferrari", modelId: "e2e-f40", confidence: i === 2 ? "UNKNOWN" : "VERIFIED" },
          },
        },
      });
    }
    const source = await registerSource({
      code: "catalog-" + org,
      revision: "1",
      name: "Test catalog",
      url: "https://example.org/catalog",
      license: "Test only",
      rightsReference: "Local fixture",
      organizationId: org,
      approvedUses: ["STORE", "INTERNAL_KNOWLEDGE_REVIEW", "B2B_API"],
    });
    const base = {
      scope: "general",
      statement: "Documented requirement for the fixture.",
      uses: ["B2B_API"],
      locator: "Fixture catalog entries",
      conditions: [],
      competencies: [],
    };
    await stageAssertions(
      source.id,
      [
        { ...base, subject: "operation:fixture", predicate: "REQUIRES", object: "product:" + parts[0] },
        ...parts.slice(1).map((id) => ({
          ...base,
          subject: "product:" + id,
          predicate: "SUPERSEDES",
          object: "product:" + parts[0],
        })),
      ],
      "fixture-author",
    );
    const ids = (await db.mechanicAssertion.findMany({ where: { sourceId: source.id } })).map((r) => r.id);
    await reviewBatch(ids, "APPROVE", "fixture-reviewer", "Fixture review");
    await reviewBatch(ids, "PUBLISH", "fixture-reviewer", "Fixture release");
    const response = await request.post("/api/v1/intelligence/evaluate", {
      headers: { Authorization: `Bearer scd_live.${keyId}.${secret}` },
      data: {
        product: "PARTS",
        operationId: "fixture",
        partId: parts[0],
        vehicle: { mode: "MODEL", make: "Ferrari", model: "F40", year: 1990 },
      },
    });
    expect(response.status()).toBe(200);
    const links = (await response.json()).data.operationParts as Array<{
      part: { id: string };
      relationship: string;
      sources: unknown[];
    }>;
    expect(links.map((l) => l.part.id)).toEqual(parts.slice(0, 2));
    expect(links[1]).toMatchObject({
      relationship: "SUPERSEDES",
      sources: [expect.anything(), expect.anything()],
    });
  } finally {
    await db.mechanicAssertion.deleteMany({ where: { source: { organizationId: org } } });
    await db.mechanicKnowledgeSource.deleteMany({ where: { organizationId: org } });
    await db.performancePart.deleteMany({ where: { id: { in: parts } } });
    await db.partCategory.deleteMany({ where: { id: org } });
    await db.partBrand.deleteMany({ where: { id: org } });
    await db.enterpriseOrganization.deleteMany({ where: { id: org } });
    await db.$disconnect();
  }
});
