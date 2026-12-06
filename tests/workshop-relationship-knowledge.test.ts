import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verifyWorkshopRelationships } from "../modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships";
import { workshopComparisonSubject } from "../modules/mechanic-intelligence/domain/workshop-relationship-index";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { findArmyManualPassage } from "../modules/mechanic-intelligence/infrastructure/army-manual-retrieval";

test("workshop edition binds each competency to conditions and a pinned source or link-only reference", () => {
  const bytes = readFileSync("data/mechanic-manuals/workshop-relationships-v1.json");
  const records = verifyWorkshopRelationships(bytes);
  assert.equal(records.length, 8);
  assert.equal(records.filter(r => r.receipt.excerptDigest).length, 5);
  assert.ok(records.every(r => r.row.conditions.length && r.row.competencies.length && !r.receipt.outcomeVerified));
  assert.throws(() => verifyWorkshopRelationships(Buffer.concat([bytes, Buffer.from(" ")])), /Unknown/);
  assert.throws(() => verifyWorkshopRelationships(bytes, []), /passage/);
});

test("only reported incompatible samples nominate a workshop relationship", () => {
  const dry = "Dry compression was 100 psi on cylinder 2.";
  const wet = "Wet compression was 124 psi on cylinder 3.";
  const question = " Does that prove ring damage?";
  const q = dry + " " + wet + question;
  assert.equal(workshopComparisonSubject(q), "principle:dry-wet-comparison");
  for (const other of [
    dry + " " + wet.replace("3.", "2.") + question,
    dry + " If " + wet + question,
    "Reference: " + dry + "\n" + wet + question,
    q.replace(question, " What is the pressure difference?"),
    "I recorded input speed and output speed on one shift. Can I confirm slip?",
    "At idle I recorded left bank trim. At raised speed I recorded bank 2 trim. Does this establish a leak?",
  ]) assert.equal(workshopComparisonSubject(other), undefined);
  assert.equal(findArmyManualPassage(q), null);
});

test("an attached reference does not displace a verified operating principle in the shop response", () => {
  const inquiry = {mode:"ENGINEERING_INQUIRY" as const, inquiry:"How do voltage drops in a series circuit relate to the supply voltage?",
    reference:"A supplied method is not a publication receipt."};
  const source = {label:"Test edition", href:"https://example.org/series"};
  const passage = {heading:"Series circuit", text:"Voltage drops along the path add to its applied voltage.", source};
  assert.equal(reviewEngineeringInquiry(inquiry, undefined, () => passage).result.disposition, "ABSTAIN");
  const result = reviewEngineeringInquiry(inquiry, undefined, () => ({...passage, operatingPrinciple:true})).result;
  assert.equal(result.explanation, passage.text);
  assert.deepEqual(result.sources, [source]);
});
