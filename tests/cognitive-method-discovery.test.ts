import test from "node:test";
import assert from "node:assert/strict";
import { prepareCognitiveSelection, applyCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import type { KnowledgePassage } from "../modules/mechanic-intelligence/domain/cognitive-contract";

const passages: KnowledgePassage[] = [
  {text:"Source cause",source:{href:"/cause",label:"Cause"},relation:{subject:"failure:joint",predicate:"CAN_CAUSE",object:"symptom:motion"}},
  {text:"Source check",source:{href:"/check",label:"Check"},relation:{subject:"failure:joint",predicate:"CHECKED_BY",object:"check:joint"}},
];

test("only a shop planner can nominate linked actions; both still see authorized individual passages", () => {
  for (const audience of ["OWNER", "SHOP"] as const) {
    const plan = prepareCognitiveSelection(["The joint moves. Why?"], passages, audience);
    assert.equal(Object.hasOwn(plan.schema.properties, "link"), audience === "SHOP");
    assert.equal(JSON.stringify(plan.user).includes("e0+e1"), audience === "SHOP");
    assert.deepEqual(plan.schema.properties.passage.enum, ["none", "e0", "e1"]);
  }
});

test("the shared selector excludes unsupported diagnostic methods and retains relevant options", () => {
  for (const audience of ["OWNER", "SHOP"] as const) {
    const isolated = ["The metal coupon weighs 1 kg. What is its mass?"];
    const options = prepareCognitiveSelection(isolated, [], audience).schema.properties;
    assert.deepEqual(options.method.enum, ["none"]);
    assert.equal(applyCognitiveSelection(isolated, {method:"shared_dependency",facts:[],calculation:"none",
      passage:"none",contradiction:"none"}, [], audience), null);
    const coupled = ["Both lamps dim together. How can I isolate the cause?"];
    const matched = prepareCognitiveSelection(coupled, [], audience).schema.properties;
    assert.ok(matched.method.enum.includes("shared_dependency"));
    assert.ok(matched.prediction?.enum.includes("shared_changes"));
  }
});
