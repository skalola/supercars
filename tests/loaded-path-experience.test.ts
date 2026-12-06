import { test } from "node:test";
import assert from "node:assert/strict";
import { matchedLoadedPath, publicPathExercises } from "../modules/mechanic-intelligence/domain/loaded-path-experience";

test("a learned path binds one measured circuit and respects terminal identities when reported out of order", () => {
  const message = publicPathExercises[0];
  const reversed = message.replace("the battery reads 13 V, feed reads 12 V and return reads 2 V",
    "return reads 2 V, feed reads 12 V and the battery reads 13 V");
  assert.equal(matchedLoadedPath([reversed])?.calculation,"loaded_path q2 q1 q0");
  for (const changed of [
    message.replace("is energized","is not energized"),
    message.replace("is energized","was switched on"),
    message.replace("battery negative post","chassis"),
    message.replace("feed reads","feed previously read"),
    message.replace("13 V","48 V"),
    message.replace("12 V","14 V"),
    message.replace("12 V","1 V"),
    message.replace("feed reads","return reads"),
    message.replace("Which side has the larger voltage loss?", "Should I replace the motor?"),
    "Reference: " + message,
  ]) assert.equal(matchedLoadedPath([changed]),undefined);
  assert.equal(matchedLoadedPath(["The battery post was loose.",message]),undefined);
});
