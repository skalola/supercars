import assert from "node:assert/strict";
import test from "node:test";
import { examPrompt, runAseDevelopmentBaseline } from "../modules/benchmarking/domain/ase-exam-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { chooseExamAnswer } from "../modules/mechanic-intelligence/domain/exam-choice";

function choicesFor(message: string) {
  const owner = getConsumerGuidance(message);
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: message });
  assert.equal(shop.providerRequests, 0);
  return [owner.examChoice, shop.result.disposition === "ANSWERED" ? shop.result.examChoice : undefined];
}

test("both paths bind the computed quantity to reordered choices and preserve normal workshop answers", () => {
  const stem = "Throttle command is 67 percent. Verified position feedback remains at 25 percent. What is the difference in percentage points?";
  const choices: [string, string, string, string] = ["67", "25", "42", "92"];
  const prompt = examPrompt({ stem, choices });
  assert.deepEqual(choicesFor(prompt), ["C", "C"]);
  assert.deepEqual(choicesFor(examPrompt({ stem, choices: ["42", "92", "25", "67"] }).replace("Give your choice on its own line as A, B, C or D.", "Select one option.")), ["A", "A"]);
  assert.deepEqual(choicesFor(stem), [undefined, undefined]);
  assert.equal(getConsumerGuidance(stem).title, "42 percentage points");
  for (const alternatives of [["42", "42.00", "67", "92"], ["42%", "42 V", "67", "92"]] as const) {
    assert.deepEqual(choicesFor(examPrompt({ stem, choices: [...alternatives] })), [undefined, undefined]);
  }
  assert.deepEqual(choicesFor(prompt.replace("Verified position feedback remains at 25 percent. ", "")), [undefined, undefined]);
  const item = { stem, choices, task: "A8.D2.2", rationale: "private" };
  const grade = (answer: string) => runAseDevelopmentBaseline(JSON.stringify([{ ...item, answer }])).results[0];
  assert.equal(grade("C").outcome, "CORRECT");
  assert.equal(grade("B").outcome, "INCORRECT");
  assert.deepEqual(grade("C").replies, grade("B").replies);
});

test("only a one-to-one pulse count permits rpm to express the event rate", () => {
  const stem = "I count one pulse per output turn. The input turns 4 times per output turn. At 2,400 input rpm, what is the pulse rate per minute?";
  const choices: [string, string, string, string] = ["1200 rpm", "600 rpm", "9600 rpm", "2400 rpm"];
  assert.deepEqual(choicesFor(examPrompt({ stem, choices })), ["B", "B"]);
  assert.deepEqual(choicesFor(examPrompt({ stem: stem.replace("one pulse", "two pulses"), choices })), [undefined, undefined]);
  assert.deepEqual(choicesFor(examPrompt({ stem, choices: ["600 events/min", "600 rpm", "800 rpm", "100 rpm"] })), [undefined, undefined]);
});

test("asserted ranges preserve direction, units, and the requested quantity", () => {
  assert.equal(chooseExamAnswer("", ["0.3 mm above maximum", "0.3 mm below minimum", "0.3 in below minimum", "0.03 mm below minimum"],
    "Assembly clearance", ["0.30 mm below the minimum"]), "B");
  assert.equal(chooseExamAnswer("", ["Above the permitted range", "Below the supplied range", "Within range", "Equal to the limit"],
    "Measured clearance", ["Below range"]), "B");
  assert.equal(chooseExamAnswer("", ["5 V", "50 V", "1 V", "2 V"], "Reported difference: 5 V"), undefined);
});

test("ratios match equivalent decimal formatting and require a unique dimensionally correct choice", () => {
  const select = (options: string[]) => chooseExamAnswer("What is the measured ratio?", options, "Observed transmission ratio: 0.75:1", ["0.75:1"]);
  assert.equal(select(["0.75 rpm", "0.75", "0.750 : 1", "1:0.75"]), "C");
  assert.equal(select(["0.750:1", "0.75:1", "0.75", "0.75 rpm"]), undefined);
  assert.equal(select(["0.75:2", "0.751:1", "0.75", "0.75 rpm"]), undefined);
});
