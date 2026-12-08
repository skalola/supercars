import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { unloadedPathReport } from "../modules/mechanic-intelligence/domain/unloaded-path-report";

test("dash pressure reports preserve urgent guidance and the qualifying measurement", () => {
  const answer = getConsumerGuidance("Oil pressure reads low on the dashboard after warmup. Could the pump be bad?");
  assert.equal(answer.urgency, "IMMEDIATE");
  assert.match(answer.detail, /mechanical gauge/);
  assert.match(answer.detail, /oil temperature and engine speed/);
});
test("continuity requires a loaded return test only when the unloaded check is reported", () => {
  const question = "can i clear the ground under load?";
  assert.match(unloadedPathReport("the return wire had continuity with the blower disconnected", question)?.detail ?? "", /blower ground terminal to battery negative/);
  assert.equal(unloadedPathReport("the ground wire had no continuity with the blower disconnected", question), undefined);
});
