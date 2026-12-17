import preview from "../../examples/parts-pilot/fitment-preview.json";
import { readFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { automotiveDemoRecords } from "../../modules/demand-recovery/domain/automotive-demo";
import { partsPilotManifest, runPartsPilotAcceptance } from "../../scripts/lib/parts-pilot-acceptance";
import { fixtureDatabase } from "./fixtures";

const org = "e2e-acceptance-retailer";
const operation = "parts.enquiry.execute";

test("synthetic retailer acceptance reconciles live-path requests, replay, and quota with shadow billing", async ({ baseURL, request }) => {
  const db = fixtureDatabase();
  const foreignOrg = randomUUID();
  const records = automotiveDemoRecords(new Date());
  try {
    await db.enterpriseOrganization.createMany({
      data: [org, foreignOrg].map((id) => ({ id, slug: id, name: "Synthetic acceptance workspace", partnerType: "PARTS_RESELLER" })),
    });
    const [{ id: revision }, { id: foreignRevision }] = await Promise.all([org, foreignOrg].map((organizationId) => db.enterpriseEnquiryDatasetRevision.create({
      data: { organizationId, name: "Synthetic acceptance catalog", classification: "CUSTOMER", sourceReference: "E2E licensed-data substitute",
        records, recordCount: records.length, checksum: randomUUID() },
      select: { id: true },
    })));
    await db.enterpriseEntitlement.create({ data: { organizationId: org, environment: "live", operation, startsAt: new Date(0) } });
    await db.enterpriseQuotaPolicy.create({ data: { organizationId: org, environment: "live", operation, windowSeconds: 86400, requestLimit: 5 } });
    const createCredential = async (scope: string) => {
      const keyId = randomBytes(12).toString("hex");
      const secret = randomBytes(24).toString("hex");
      await db.enterpriseApiCredential.create({
        data: { organizationId: org, name: scope, keyId, secretHash: hashEnterpriseApiSecret(secret), environment: "live",
          status: "ACTIVE", scopes: [scope], manufacturerSlugs: ["ferrari"] },
      });
      return `scd_live.${keyId}.${secret}`;
    };
    const credential = await createCredential("parts:enquiry:execute");
    const reporting = await createCredential("parts:usage:read");
    const diagnosticPayload = { datasetRevisionId: revision, message: "What does P0302 mean? Diagnose the engine shake and suggest a new part.", solutionVersion: "1.0" };
    const diagnosticHeaders = { Authorization: `Bearer ${credential}`, "Idempotency-Key": "diagnosis-boundary" };
    const diagnostic = await request.post("/api/v1/parts/enquiries", { headers: diagnosticHeaders, data: diagnosticPayload });
    expect(diagnostic.status()).toBe(403);
    expect((await diagnostic.json()).error.code).toBe("CAPABILITY_NOT_ALLOWED");
    expect((await request.post("/api/v1/parts/enquiries", { headers: diagnosticHeaders, data: {
      ...diagnosticPayload, message: "My engine shakes at idle", vehicle: { mode: "MODEL", make: "Ferrari", model: "458 Italia", year: 2014 },
    } })).status()).toBe(403);
    const forged = await request.post("/api/v1/parts/enquiries", { headers: diagnosticHeaders, data: {
      ...diagnosticPayload, profile: "consumer", grants: ["ASSESS_SYMPTOM"], toolPlan: ["CHECK_APPLICATION"],
    } });
    expect(forged.status()).toBe(400);
    expect(await db.enterpriseRecoveryAgentRun.count({ where: { organizationId: org } })).toBe(0);
    const manifest = partsPilotManifest.parse(JSON.parse(await readFile("examples/parts-pilot/ferrari-synthetic.json", "utf8")));
    const verified = new Set<string>();
    const report = await runPartsPilotAcceptance(manifest, { origin: baseURL!, credential, revision, executionId: "fixture-v1" }, async (url, init) => {
      const response = await fetch(url, init);
      const { message } = JSON.parse(String(init?.body));
      const sample = preview.find(item => item.message === message);
      if (sample) {
        expect((await response.clone().json()).data).toMatchObject(sample.response);
        verified.add(sample.message);
      }
      return response;
    });
    expect(verified.size).toBe(preview.length);
    expect(report.reports, JSON.stringify(report.reports)).toHaveLength(4);
    expect(report.passingScenarios, JSON.stringify(report.reports)).toBe(4);
    expect(report.completedTurns).toBe(5);
    expect(report.unsupportedPositiveTurns).toBe(0);
    expect(report.totalReportedTokens).toBe(0);
    const deniedEvidence = { ...manifest.scenarios[0], replay: false, expected: { ...manifest.scenarios[0].expected, supported: [] } };
    const disagreement = await runPartsPilotAcceptance({ ...manifest, scenarios: [deniedEvidence] }, {
      origin: baseURL!, credential, revision, executionId: "fixture-v1",
    });
    expect(disagreement.unsupportedPositiveTurns).toBe(1);
    expect(disagreement.freshlyCompletedTurns).toBe(0);
    expect(disagreement.passingScenarios).toBe(0);

    const headers = { Authorization: `Bearer ${credential}`, "Idempotency-Key": "tenant-and-limit-checks" };
    const submit = (datasetRevisionId: string) => request.post("/api/v1/parts/enquiries", { headers, data: {
      datasetRevisionId, message: manifest.scenarios[0].message, solutionVersion: "1.0",
    } });
    expect((await submit(foreignRevision)).status()).toBe(404);
    const overQuota = await submit(revision);
    expect(overQuota.status()).toBe(429);
    const externalFallback = await request.post("/api/v1/parts/enquiries", { headers, data: {
      datasetRevisionId: revision, message: "Check fitment", vehicle: { mode: "MODEL", make: "Ferrari", model: "458 Italia", year: 2014 },
    } });
    expect(externalFallback.status()).toBe(422);
    expect((await externalFallback.json()).error.code).toBe("COMPANY_PROVIDER_NOT_APPROVED");

    const runIds = report.reports.flatMap(({ turns }) => turns.filter(({ turn }) => turn !== "replay").map(({ runId }) => runId!));
    const ledger = await db.enterprisePartsShadowSettlement.findMany({ where: { organizationId: org } });
    expect(ledger.map(({ runId }) => runId).sort()).toEqual(runIds.sort());
    const month = ledger[0].completedAt.toISOString().slice(0, 7);
    const statement = await request.get(`/api/v1/parts/usage?month=${month}`, { headers: { Authorization: `Bearer ${reporting}` } });
    expect(statement.status()).toBe(200);
    const data = (await statement.json()).data;
    expect(data.mode).toBe("SHADOW");
    expect(data.statement.lines.map(({ units }: { units: string }) => units)).toEqual(["0", "0", "5"]);
    expect(data.statement.subtotalCents).toBe("75000");
  } finally {
    await db.enterprisePartsShadowSettlement.deleteMany({ where: { organizationId: org } });
    await db.enterpriseRecoveryAgentRun.deleteMany({ where: { organizationId: org } });
    await db.enterpriseEnquiryConversation.deleteMany({ where: { organizationId: org } });
    await db.enterpriseOrganization.deleteMany({ where: { id: { in: [org, foreignOrg] } } });
    await db.$disconnect();
  }
});
