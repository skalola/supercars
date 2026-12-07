import assert from "node:assert/strict";
import test from "node:test";
import { engineeringObservations } from "../modules/mechanic-intelligence/domain/engineering-perception";

test("labeled alternatives cannot become observations at either end of a calculation", () => {
  const stem = "A loaded connection has 0.03 ohm resistance and carries 20 A. What voltage drop follows?";
  const choices = " A) 0.06 V B) 0.6 V C) 6 V D) 60 V Select one option.";
  assert.deepEqual(engineeringObservations([stem + choices]), engineeringObservations([stem]));
  assert.deepEqual(engineeringObservations([stem, "A) 2 V and B) 4 V were measured."]).map(q => q.value), [0.03, 20, 2, 4]);
});
