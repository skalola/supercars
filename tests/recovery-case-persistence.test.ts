import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const schema = readFileSync(join(root, "prisma/schema.prisma"), "utf8");
const persistence = readFileSync(join(root, "lib/enterprise/recovery-cases.ts"), "utf8");
const approvalRoute = readFileSync(join(root, "app/api/account/enterprise-recovery-cases/[caseId]/approval/route.ts"), "utf8");

test("recovery cases and approvals are organization isolated and query indexed", () => {
  assert.match(schema, /model EnterpriseRecoveryCase[\s\S]*@@unique\(\[organizationId, requestReference\]\)/);
  assert.match(schema, /model EnterpriseRecoveryApproval[\s\S]*@@index\(\[organizationId, occurredAt\]\)/);
  assert.match(persistence, /where: \{ id: input\.recoveryCaseId, organizationId: input\.organizationId \}/);
});

test("approval persistence is audited and cannot execute an external action", () => {
  assert.match(persistence, /executionStatus: "BLOCKED"/);
  assert.match(persistence, /enterpriseAuditEvent\.create/);
  assert.doesNotMatch(persistence, /fetch\(|webhook|quote\.create|order\.create/i);
  assert.match(approvalRoute, /canApproveRecoveryCase\(membership\.role\)/);
});

test("pilot cases bind to an active protocol and cohort reassignment is blocked", () => {
  assert.match(schema, /pilotProtocolId\s+String\?/);
  assert.match(persistence, /isPilotProtocolActive\(protocol, now\)/);
  assert.match(persistence, /isPilotCohortAssignmentAllowed/);
  assert.match(persistence, /cohortReassignment: "BLOCKED"/);
});
