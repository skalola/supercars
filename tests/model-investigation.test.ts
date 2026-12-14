import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareCognitiveSelection, reviewCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { investigationPrompt, readInvestigationEnvelope } from "../modules/mechanic-intelligence/domain/model-investigation";

test("a finding without a tool is valid model output and leaves tool verification independent", () => {
  const turns = ["What physical principle explains a viscous fluid's response to shear?"];
  const prompt = investigationPrompt(prepareCognitiveSelection(turns, [], "OWNER"));
  assert.ok(prompt.schema.required.includes("finding"));
  assert.deepEqual(prompt.schema.properties.calculation.enum, ["none"]);
  const envelope = readInvestigationEnvelope({
    finding:"CONCEPTUAL_EXPLANATION", answer:"A conceptual proposal.", calculation:"none",
    method:"none", passage:"none", contradiction:"none", facts:[],
  });
  assert.equal(envelope?.finding.kind, "CONCEPTUAL_EXPLANATION");
  assert.equal(reviewCognitiveSelection(turns, envelope?.selection, [], "OWNER").reason, "NO_APPLICABLE_FINDING");
  assert.equal(readInvestigationEnvelope({finding:"VERIFIED", answer:"Unverified model text"}), undefined);
});
