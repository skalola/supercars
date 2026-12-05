import assert from "node:assert/strict";
import test from "node:test";
import { blindReview } from "../scripts/mechanic-transfer/review";
import fixture from "../examples/mechanic-training/circuit-transfer-holdout-v1.json";
import { assess, casesSchema, generationSchema, measurementAgreement, makePrompt, renderProposal, selectedKey } from "../scripts/mechanic-transfer/experiment";

const cases = casesSchema.parse(fixture);
test("automatic evidence depends only on the inquiry and distinguishes the test method from the component", () => {
  for (const item of cases) {
    assert.equal(selectedKey("none", item), null);
    assert.equal(selectedKey("manual", item), item.gold);
    assert.equal(selectedKey("automatic", item), selectedKey("automatic", { ...item, id: "blinded", gold: "decoy" }));
  }
  assert.equal(selectedKey("automatic", cases[3]), cases[3].gold);
  assert.equal(selectedKey("automatic", cases[4]), cases[4].gold);
  assert.equal(selectedKey("automatic", cases[5]), null);
  assert.equal(selectedKey("manual", cases[5]), null);
});

test("prompts omit scoring keys, retrieval labels, and review metadata", () => {
  const evidence = { key: "e1", statement: "A relationship.", condition: "While loaded.", limitation: "Use the specified limit." };
  assert.deepEqual(JSON.parse(makePrompt(cases[0].inquiry, evidence)), { inquiry: cases[0].inquiry, evidence: [evidence] });
  assert.deepEqual(JSON.parse(makePrompt(cases[0].inquiry, null)).evidence, []);
});

test("format, conclusion, next test and invented citations have distinct scoring outcomes", () => {
  const item = cases[0];
  const answer = { decision: item.decision, nextTest: item.nextTest, answer: "Confirm capacity during cranking.", evidenceIds: [] as string[] };
  assert.equal(assess(JSON.stringify(answer), item, null).correct, true);
  assert.equal(assess(JSON.stringify({ ...answer, evidenceIds: ["absent"] }), item, null).correct, false);
  const wrongTest = assess(JSON.stringify({ ...answer, nextTest: "REPLACE_COMPONENT" }), item, item.gold);
  assert.ok(wrongTest.format && wrongTest.conclusion && !wrongTest.nextTest);
  assert.equal(assess("Unstructured prose", item, null).format, false);
});

test("the mechanic sees the selected test and any faulty advice without the retrieval-arm key", () => {
  const item = cases[0];
  const packet = blindReview([item], [{ id: "example-1", caseId: item.id,
    raw: JSON.stringify({ decision: item.decision, nextTest: "REPLACE_COMPONENT", answer: "Replace it.", evidenceIds: ["hidden-id"] }) }]);
  assert.match(packet, /REPLACE_COMPONENT/);
  assert.match(packet, /Replace it\./);
  assert.doesNotMatch(packet, /hidden-id|drop-across-current-path/);
});

test("pilot runner uses the local inference port and the decoder receives the scoring vocabulary", async () => {
  const { pilotEndpoint } = await import("../scripts/mechanic-transfer/pilot-model");
  assert.equal(pilotEndpoint("18174"), "http://127.0.0.1:18174");
  for (const port of ["0", "65536", "18174/other", "https://example.com"]) assert.throws(() => pilotEndpoint(port));
  const schema = generationSchema("chapter");
  assert.deepEqual(schema.required, ["meter", "probeA", "probeB", "load", "comparison", "question", "citation"]);
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(schema.properties?.citation, { type: "string", enum: ["NONE", "chapter"] });
});

test("a supplied citation is the only citable key and an unrecorded probe cannot establish a path", () => {
  const facts = { probeA: "LOAD_RETURN", probeB: "BATTERY_NEG", meter: "VOLTAGE", load: "OPERATING", comparison: "WITHIN_LIMIT", question: "INTERPRET_TEST" } as const;
  const raw = JSON.stringify({ ...facts, citation: "chapter" });
  const output = renderProposal(raw, "chapter");
  assert.equal(output?.answer.nextTest, "CHECK_FEED_UNDER_LOAD");
  assert.deepEqual(output?.answer.evidenceIds, ["chapter"]);
  assert.equal(renderProposal(raw, "different"), undefined);
  assert.equal(renderProposal(raw, null), undefined);
  for (const difference of [{ probeA: "LOAD_FEED" }, { probeB: "UNKNOWN" }, { probeA: "BATTERY_NEG" }, { load: "UNKNOWN" }, { comparison: "NO_COMPARISON" }]) {
    assert.equal(renderProposal(JSON.stringify({ ...facts, ...difference, citation: "NONE" }), null)?.answer.nextTest, "CLARIFY_MEASUREMENT");
  }
  const reversed = { ...facts, probeA: facts.probeB, probeB: facts.probeA };
  assert.ok(measurementAgreement(facts, reversed).endpoints);
  assert.equal(renderProposal(JSON.stringify({ ...reversed, citation: "NONE" }), null)?.answer.nextTest, output?.answer.nextTest);
});

test("external power during a resistance test overrides an operating-current question", () => {
  const report = { probeA: "UNKNOWN", probeB: "UNKNOWN", meter: "RESISTANCE", load: "ENERGIZED", comparison: "NO_COMPARISON", question: "FEED_CAPACITY", citation: "NONE" };
  assert.equal(renderProposal(JSON.stringify(report), null)?.answer.nextTest, "VERIFY_ISOLATION_THEN_RETEST");
  assert.equal(renderProposal(JSON.stringify({ ...report, load: "ISOLATED" }), null)?.answer.nextTest, "CHECK_FEED_UNDER_LOAD");
  assert.equal(renderProposal(JSON.stringify({ ...report, load: "UNKNOWN" }), null)?.answer.nextTest, "CLARIFY_MEASUREMENT");
});
