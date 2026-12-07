import assert from "node:assert/strict";
import test from "node:test";
import { linkedShaftSpeed } from "../modules/mechanic-intelligence/domain/shaft-turn-relationship";
import { compressionInquiry } from "../modules/mechanic-intelligence/domain/cylinder-sealing-guidance";
import { physicalRelationships } from "../modules/mechanic-intelligence/domain/physics/relationships";

test("mean speed ratios preserve the requested order and require comparable counts", () => {
  const question = "calculate the input to output speed ratio?";
  const counts = "the output shaft makes 8 revolutions while the input shaft makes 12";
  assert.equal(linkedShaftSpeed(counts + " in the same interval", question)?.title, "1.5:1");
  assert.equal(linkedShaftSpeed(counts + " during separate intervals", question), undefined);
  assert.equal(linkedShaftSpeed(counts.replace("8 revolutions", "0 revolutions") + " in the same interval", question), undefined);
});

test("cranking balance and calibrated pressure traces have different evidentiary scope", () => {
  const report = "the cylinders have similar cranking current peaks with no measured pressure reading";
  const question = "does this establish 192 psi?";
  assert.match(compressionInquiry(report, question)?.title ?? "", /unmeasured/);
  assert.equal(compressionInquiry(report + " but a calibrated pressure transducer is available", question)?.title === "Absolute cylinder pressure is unmeasured", false);
});

test("a contact resistance is associated with current on its own branch", () => {
  const premise = physicalRelationships.find(r => r.id === "ohmic-branch")!.premise;
  assert.equal(premise.test("the branch carries 8 amps and its loaded joint measures 0.02 ohms"), true);
  assert.equal(premise.test("the branch carries 8 amps and a different loaded joint measures 0.02 ohms"), false);
});
