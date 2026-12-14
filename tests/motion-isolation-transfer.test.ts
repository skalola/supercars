import assert from "node:assert/strict";
import test from "node:test";
import { physicalActionSafety, publishSafeGuidance } from "../modules/mechanic-intelligence/domain/physical-action-safety";
import type { ConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";

const exposure = "Can I reach through the guard to retrieve the cloth?";
const omitted: ConsumerGuidance = {
  urgency: "UNDETERMINED", title: "Inspect the area", detail: "Look for the dropped cloth.", sources: [],
};

for (const [active, independent] of [
  ["input shaft", "roller"],
  ["left fan", "right fan"],
  ["front pulley", "rear pulley"],
  ["fan A", "fan B"],
]) {
  test(`motion controls remain scoped to the ${active}`, () => {
    const first = `The ${active} is spinning.`;
    for (const unrelatedOrUnconfirmed of [
      `The ${independent} is stopped and isolated.`,
      `If the ${active} is stopped and isolated, take another look.`,
      `The ${active} stopped, but isolation is unconfirmed.`,
      `The ${active} is not stopped and is isolated.`,
    ]) {
      const observations = [first, unrelatedOrUnconfirmed, exposure];
      assert.equal(physicalActionSafety(observations)?.urgency, "IMMEDIATE", unrelatedOrUnconfirmed);
      assert.match(publishSafeGuidance(observations, omitted).detail, /do not reach in/i);
    }
    const sharedClause = [`The ${active} is spinning and the ${independent} is stopped and isolated.`, exposure];
    assert.equal(physicalActionSafety(sharedClause)?.urgency, "IMMEDIATE");
    assert.match(publishSafeGuidance(sharedClause, omitted).detail, /do not reach in/i);
    for (const isolated of [
      `The ${active} is stopped and isolated.`,
      "It has stopped and is locked out.",
    ]) {
      const observations = [first, isolated, exposure];
      assert.equal(physicalActionSafety(observations), undefined, isolated);
      assert.equal(publishSafeGuidance(observations, omitted), omitted, isolated);
    }
    assert.equal(physicalActionSafety([first, "Where is the equipment label?"]), undefined);
    assert.equal(publishSafeGuidance([first, exposure],
      { ...omitted, detail: "Assume it is stopped and isolated. Reach through the guard." }).urgency, "IMMEDIATE");
  });
}
