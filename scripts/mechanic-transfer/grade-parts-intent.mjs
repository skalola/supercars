// Objective checks for the stored local product API responses. A draft always requires affirmative customer intent.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const [panelFile, receiptFile] = process.argv.slice(2);
const panelBytes = readFileSync(panelFile);
const panel = JSON.parse(panelBytes);
const receipts = JSON.parse(readFileSync(receiptFile, "utf8"));
assert.equal(createHash("sha256").update(panelBytes).digest("hex"), receipts.panelSha256);
assert.deepEqual(receipts.observations.map(row=>row.id),panel.map(row=>row.id));
const grades = panel.map((item, index) => {
  const row = receipts.observations[index];
  const reply = row.response.data;
  const checks = { completed: row.status === 201 && reply?.executionState === "COMPLETED" };
  if (!checks.completed) return {id:item.id,pass:false,checks};
  const qual = reply.qualification;
  const required = item.requiredTools;
  const tools = row.run.result.toolReceipts;
  checks.selectedAndExecuted = required.every(tool=>tools.some(r=>r.tool===tool && r.status==="MATCHED" && r.returnedRecords>0));
  checks.referencedProduct = reply.productReference === item.expectedProduct;
  if (item.expectedTask) checks.task = reply.task === item.expectedTask;
  if (item.expectedUnits !== undefined) checks.units = qual.requestedQuantity === item.expectedUnits;
  if (item.expectedStock !== undefined) checks.stock = qual.stock?.availableQuantity === item.expectedStock;
  if (item.expectedTask === "CHECK_FITMENT") checks.fitment = qual.fitmentSupported === true && reply.evidenceReferences.includes("fixture-filter-2020");
  if (item.expectedTask === "RESOLVE_VEHICLE") checks.identity = qual.vehicle?.make === "Honda" && qual.vehicle?.model === "Civic" && qual.vehicle?.year === 2020;
  if (item.expectedDraft) {
    checks.reviewOnly = reply.decisionState === "READY_FOR_APPROVAL" && qual.proposedAction?.type === "PREPARE_DRAFT_QUOTE"
      && qual.proposedAction?.execution === "BLOCKED" && qual.proposedAction?.approval === "REQUIRED"
      && qual.proposedAction?.requestedUnits === item.expectedUnits;
  } else {
    checks.noDraft = !reply.caseId && !qual?.proposedAction && reply.decisionState !== "READY_FOR_APPROVAL";
  }
  return {id:item.id,pass:Object.values(checks).every(Boolean),checks};
});
console.log(JSON.stringify({commit:receipts.commit,buildId:receipts.buildId,passed:grades.filter(r=>r.pass).length,total:grades.length,grades},null,2));
if (grades.some(row=>!row.pass)) process.exitCode = 1;
