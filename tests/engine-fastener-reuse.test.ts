import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...reports: string[]) => replayMechanicConversation(reports, {})!.guidance;
const arp = "Can I reuse this ARP connecting rod bolt?";
const original = "Original free length 2.5000 inch.";
const current = "Current free length 2.5010 inch.";

test("asks for the fastener application before selecting its reuse policy", () => {
  assert.match(reply("Can I reuse my engine bolts?").question ?? "", /engine.*(?:joint|location)/i);
  assert.match(reply("Main cap bolts use a final angle. Are they single use?").detail, /angle.*rotation/i);
});

test("keeps Detroit main and rod cap procedures distinct", () => {
  assert.match(reply("Can I reuse the stock DD15 main bearing cap bolts?").detail, /maximum.*length/i);
  assert.match(reply("Can I reuse the stock DD15 rod cap bolts?").detail, /new rod cap bolts/i);
});

test("distinguishes the Infiniti service bolt and paired replacement scope", () => {
  const answer = reply("Can I reuse the VK56 rod cap bolts on my QX80?").detail;
  assert.match(answer, /long.thread/i);
  assert.match(answer, /both bolts on the affected rod/i);
});

test("compares two unloaded lengths on one identified ARP bolt across turns", () => {
  assert.match(reply(arp, original).question ?? "", /current.*(?:free|unloaded) length/i);
  assert.match(reply(arp, original, current).detail, /0.001 in.*replace this bolt/i);
  assert.match(reply(arp, original, "Current free length 63.51 mm.").detail, /below.*criterion/i);
});

test("an installation stretch cannot stand in for the post-disassembly measurement", () => {
  const answer = reply(arp, original, "Installed length 2.506 inch.").detail;
  assert.match(answer, /unloaded/i);
  assert.doesNotMatch(answer, /replace this bolt/i);
});

test("galling remains grounds for replacement after a dimensional check", () => {
  const answer = reply(arp, "The threads are galled.", original, current).detail;
  assert.match(answer, /galling|galled/i);
  assert.match(answer, /replace/i);
});

test("withholds a permanent-set verdict for guessed, conflicting or unrelated measurements", () => {
  for (const entry of ["Could the current free length be 2.5010 inch?", "Another bolt. Current free length 2.5010 inch.",
    "Current free length about 2.5010 inch.", "Current free length 2.501 inch or 2.510 inch."]) {
    assert.doesNotMatch(reply(arp, original, entry).detail, /replace this bolt|below.*criterion/i, entry);
  }
  assert.doesNotMatch(reply(arp, original, "My tire is flat.", current).detail, /replace this bolt/i);
  assert.equal(reply(arp, "My brake pedal goes to the floor.").urgency, "IMMEDIATE");
});

test("a confirmed replacement instruction takes precedence over a length comparison", () => {
  const answer = reply(arp, "The service manual requires new bolts.", original, "Current free length 2.5000 inch.");
  assert.match(answer.detail, /procedure you identified calls for new hardware/i);
  assert.doesNotMatch(answer.detail, /below.*criterion/i);
});

test("a reference to aftermarket instructions cannot identify the installed bolt", () => {
  const answer = reply("Can I reuse this OE rod bolt? I found an ARP chart.", original, current);
  assert.doesNotMatch(answer.detail, /replace this bolt|below.*criterion/i);
});

test("applies the correct Detroit main-cap length criterion only to identified OE hardware", () => {
  const check = (model: string, sample: string) => reply("Can I reuse my " + model + " main cap bolts?", sample).detail;
  assert.match(check("stock DD13", "176 mm"), /exceeds the DD13 maximum of 175.5 mm/i);
  assert.match(check("stock DD15", "Measured length 200.5 mm."), /meets the DD15 maximum-length check/i);
  for (const model of ["DD15", "stock DD13 or DD15", "aftermarket DD15"]) {
    assert.doesNotMatch(check(model, "201 mm"), /exceeds the DD/i);
  }
  assert.doesNotMatch(check("stock DD13", "Is it 176 mm?"), /exceeds the DD/i);
});
