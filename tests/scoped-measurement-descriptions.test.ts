import assert from "node:assert/strict";
import test from "node:test";
import { engineeringCalculation } from "../modules/mechanic-intelligence/domain/engineering-calculation";

test("pair the reported shafts only within an explicit sample", () => {
  const message = "Transmission input speed is 1500 rpm and output shaft speed is 500 rpm in the same steady sample. What is the measured input-to-output speed ratio?";
  assert.match(engineeringCalculation(message)?.title ?? "", /3:1/);
  assert.doesNotMatch(engineeringCalculation(message.replace("the same steady sample","different samples"))?.title ?? "", /3:1/);
});
test("bind a thickness list to one disc and one radius", () => {
  const message = "On one brake disc, thickness measurements at equal angular intervals on the same radius are 20.05, 20.09 and 20.02 mm. What is the observed thickness variation?";
  assert.equal(engineeringCalculation(message)?.title, "0.07 mm");
  for (const invalid of [message.replace("same radius","outer and inner radii"),message.replace("one brake disc","two brake discs"),message.replace("20.09","unknown")])
    assert.notEqual(engineeringCalculation(invalid)?.title,"0.07 mm");
});
