import assert from "node:assert/strict";
import test from "node:test";
import { findArmyManualPassage } from "../modules/mechanic-intelligence/infrastructure/army-manual-retrieval";
import { groundConsumer } from "../modules/mechanic-intelligence/domain/manual-grounding";
import { probeMechanicAgents } from "../scripts/probe-mechanic-agents";

test("the owner and partner explain a component using the same cited edition", () => {
  const question = "What is the function of a fuel pump?";
  const passage = findArmyManualPassage(question)!;
  assert.match(passage.text, /delivers gasoline from the fuel tank to the engine/i);
  assert.match(passage.source.href, /#page=114$/);
  const result = probeMechanicAgents(question);
  for (const reply of [result.owner, result.partner]) assert.ok(reply.text.includes(passage.text));
});

test("irrelevant prompts and unsafe situations cannot acquire a manual recommendation", () => {
  for (const input of ["What does a mortgage do?", "a".repeat(501), "What is the high-voltage interlock?"]) {
    assert.equal(findArmyManualPassage(input), null);
  }
  const urgent = { urgency: "IMMEDIATE" as const, title: "Stop", detail: "Stop", sources: [] };
  assert.equal(groundConsumer("What does a fuel pump do?", urgent, findArmyManualPassage("What does a fuel pump do?")), urgent);
});

test("a chapter hit cannot turn an unresolved workshop report into a diagnosis", () => {
  const inquiry = "My fuel pump makes a noise; does that establish a failure?";
  const existing = { urgency: "UNDETERMINED" as const, title: "More evidence needed", detail: "Verify the complaint.", sources: [] };
  const passage = findArmyManualPassage("What is the function of a fuel pump?")!;
  const reply = groundConsumer(inquiry, existing, passage);
  assert.equal(reply.detail, existing.detail);
  assert.equal(reply.title, existing.title);
  assert.deepEqual(reply.sources, [passage.source]);
});

test("an expected behavior inquiry can use the same passage in both answer paths", () => {
  const question = "Why does hydraulic pressure applied to the wheel cylinders move the shoes?";
  const evidence = { heading: "Wheel cylinder", text: "Hydraulic pressure drives the pistons apart and pushes the shoes outward.", source: {
    label: "Test passage", href: "https://example.org/manual#page=1" } };
  const result = probeMechanicAgents(question, () => evidence);
  for (const reply of [result.owner, result.partner]) {
    assert.ok(reply.text.includes(evidence.text));
    assert.ok(reply.sources.some(source => source.href === evidence.source.href));
  }
});

test("operating vocabulary cannot promote an inspection or replacement decision", () => {
  const passage = findArmyManualPassage("What is the function of a fuel pump?")!;
  for (const q of ["Which part should be replaced when the pump output pressure falls?", "How can I safely test the pump pressure?"]) {
    const replies = probeMechanicAgents(q, () => passage);
    assert.notEqual(replies.partner.disposition, "ANSWERED");
    assert.ok(!replies.owner.text.includes(passage.text));
  }
  assert.equal(findArmyManualPassage("Why does my bank charge a late payment fee?"), null);
});

test("a supply observation alone cannot verify mechanical travel, even outside hydraulics", () => {
  const evidence = { heading: "Fan control", text: "The control voltage actuates the fan motor.", source: { label: "Fixture", href: "https://example.org/manual" } };
  const q = "Does control voltage alone establish that the fan motor turns?";
  const result = probeMechanicAgents(q, () => evidence);
  for (const reply of [result.owner, result.partner]) assert.match(reply.text, /alone does not verify movement/i);
  const unrelated = { ...evidence, text: "Oil pressure opens a relief valve." };
  assert.equal(probeMechanicAgents(q, () => unrelated).partner.disposition, "ABSTAIN");
  const direct = "Does control voltage plus verified motor travel establish that the fan turns?";
  assert.equal(probeMechanicAgents(direct, () => evidence).partner.disposition, "ABSTAIN");
});
