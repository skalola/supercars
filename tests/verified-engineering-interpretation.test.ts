import test from "node:test";
import assert from "node:assert/strict";
import { verifiedInterpretation } from "@/modules/mechanic-intelligence/domain/verified-interpretation";
import { preserveDiagnosticCheck } from "@/modules/mechanic-intelligence/domain/cognitive-guidance";
import type { ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";

test("an inclusive engineering bound differs from a nominal target, a second limit, a fault decision and mixed samples", () => {
  for (const audience of ["OWNER", "SHOP"] as const) {
    const resolve = (text: string) => verifiedInterpretation([text], [], audience);
    assert.match(
      resolve("Clearance measured 0.3 mm. The specified maximum is 0.3 mm. Does it meet the limit?")
        ?.finding ?? "",
      /meets the supplied maximum/,
    );
    assert.match(
      resolve("Current measured 50 mA. The supplied minimum is 0.1 A. Does the current pass?")?.finding ?? "",
      /does not meet the supplied minimum/,
    );
    for (const q of [
      "It measured 8 V. The nominal target is 12 V. Does it pass?",
      "The minimum is 2 V. The maximum is 3 V. Does the reading pass?",
      "The inlet measured 110 kPa. The outlet minimum for this test is 120 kPa. Does it meet the limit?",
      "Today it measured 100 kPa. The minimum yesterday was 150 kPa. Does it pass?",
      "Free play measured 1 mm. The specified maximum is 0.75 mm. Does this prove which part needs repair?",
      "The gauge may have read wrong at 20 kPa. The supplied minimum is 25 kPa. Does it meet the limit?",
      "It measured 6 A. The specified maximum is 7 bar. Does it exceed the limit?",
    ])
      assert.equal(resolve(q), null, q);
  }
});

test("only a current selected principle supplements an existing test", () => {
  const source = { label: "public teaching fixture", href: "https://example.invalid/fixture" };
  const base: ConsumerGuidance = {
    urgency: "UNDETERMINED",
    title: "Preserve the existing observation",
    detail: "Original scope",
    equivalentAnswers: ["inspect"],
    sources: [],
  };
  const presented: ConsumerGuidance = {
    ...base,
    title: "Technical background",
    detail: "Do not copy arbitrary advice",
    sources: [source],
  };
  const theory = {
    source,
    text: "An operating principle.",
    relation: { subject: "principle:fixture", predicate: "PRODUCES", object: "function:fixture" },
  };
  const cause = {
    ...theory,
    text: "A possible cause.",
    relation: { ...theory.relation, predicate: "CAN_CAUSE" },
  };
  const merged = preserveDiagnosticCheck(base, presented, [theory, cause], false);
  assert.equal(merged.title, base.title);
  assert.deepEqual(merged.equivalentAnswers, base.equivalentAnswers);
  assert.equal(merged.detail, "Original scope An operating principle.");
  assert.deepEqual(merged.sources, [source]);
  for (const passages of [[], [theory], [{ ...theory, sourceRevision: "1", assertionIds: ["elsewhere"] }]]) {
    assert.equal(
      verifiedInterpretation(
        ["What is the function of the thermostat in the engine coolant circuit?"],
        passages,
        "OWNER",
      ),
      null,
    );
  }
});
