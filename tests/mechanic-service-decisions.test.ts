import assert from "node:assert/strict";
import test from "node:test";
import { examPrompt } from "../modules/benchmarking/domain/ase-exam-baseline";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import type { ExamChoice } from "../modules/mechanic-intelligence/domain/exam-choice";

const drum = "A drum is marked with a maximum inside diameter of 245.0 mm. The largest valid measurement is 245.3 mm. Which result follows?";
const atf = "The ATF level procedure requires a temperature range of 76 to 94 degrees F. The level check was done at 71 degrees F. Which conclusion is supported?";
const dimensions = ["The shoe clearance exceeds the stated maximum", "The inside diameter exceeds the stated maximum", "It is exactly on the limit", "The drum needs machining"] as const;
const actions = ["Recheck the engine oil level in the specified window", "Recheck the fluid level outside the specified window",
  "Recheck the fluid level within the specified temperature range", "The level is low"] as const;

function verify(stem: string, options: readonly [string, string, string, string], expected?: ExamChoice) {
  const inquiry = examPrompt({ stem, choices: [...options] });
  const owner = replayMechanicConversation([inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry }));
  assert.equal(shop.providerRequests, 0);
  const partnerChoice = shop.result.disposition === "ANSWERED" ? shop.result.examChoice : undefined;
  assert.deepEqual([owner.examChoice, partnerChoice], [expected, expected]);
}

test("drum condition changes the supported finding when only the observed diameter changes", () => {
  verify(drum, dimensions, "B");
  verify(drum.replace("245.3", "245.0"), dimensions, "C");
  verify(drum.replace("245.3", "244.7"), dimensions);
});

test("a named limit follows the measured quantity across components and limit directions", () => {
  const stem = "The steering flow minimum is 10 L/min. My steering flow reads 7 L/min. Which result follows?";
  verify(stem, ["The steering flow exceeds the maximum", "The crankcase flow falls below the minimum",
    "The steering flow falls below the minimum", "The pump failed"], "C");
  verify(stem.replaceAll("steering", "crankcase"), ["The crankcase flow exceeds the maximum", "The crankcase flow falls below the minimum",
    "The steering flow falls below the minimum", "The pump failed"], "B");
});

test("the recheck applies to the specified fluid and temperature condition on either side of the window", () => {
  verify(atf, actions, "C");
  verify(atf.replace("71 degrees", "105 degrees"), ["The level is high", "Repeat the ATF level check inside the specified range",
    "Repeat the pressure check inside the specified range", "The fluid level is within specification"], "B");
  verify(atf.replace("71 degrees", "76 degrees"), actions);
  verify(atf, ["Recheck the level between 76 and 94 degrees C", "Recheck the ATF level between 76 and 94 degrees F",
    "Recheck the level between 76 and 95 degrees F", "Recheck the level between 71 and 94 degrees F"], "B");
  verify(atf.replace("ATF level", "fluid-level"), ["Recheck the ATF level within the specified range", actions[0], actions[1], actions[3]]);
});

test("a plausible option cannot supply missing evidence or resolve two equivalent choices", () => {
  verify(drum.replace("The largest valid measurement is 245.3 mm. ", ""), dimensions);
  verify(atf.replace("The level check was done at 71 degrees F. ", ""), actions);
  verify(drum, [dimensions[1], "It already exceeds the diameter limit", dimensions[2], dimensions[3]]);
  verify(atf, [actions[2], "The level needs to be checked in the specified window", actions[1], actions[3]]);
  verify(drum, ["The outside diameter exceeds the maximum", "The diameter exceeds the minimum", "The diameter exceeds the maximum and the drum must be replaced", "The new drum exceeds the maximum"]);
  verify(atf, [actions[0], "Check the level in the coolant temperature range", "Repeat the level check at 71 degrees F", "Repeat the level check in the specified range and add fluid"]);
});
