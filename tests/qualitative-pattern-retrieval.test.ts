import test from "node:test";
import assert from "node:assert/strict";
import { qualitativeIdleTrimInquiry } from "../modules/mechanic-intelligence/domain/fuel-trim-operating-points";
import { outletSelectionInquiry } from "../modules/mechanic-intelligence/domain/hvac-family-guidance";

test("retrieve an idle correction hypothesis only when the same observation improves", () => {
  const report = "Positive fuel trim at idle falls toward zero at higher engine speed. Which intake fault fits?";
  assert.ok(qualitativeIdleTrimInquiry(report)?.sources.length);
  for (const other of ["oil pressure falls", "bank two falls", "never falls"])
    assert.equal(qualitativeIdleTrimInquiry(report.replace("falls",other)), undefined);
});
test("actual outlet must disagree with selection", () => {
  const report = "Air blows only through the dashboard vents even when I select floor. Which control should be checked?";
  assert.ok(outletSelectionInquiry(report)?.sources.length);
  assert.equal(outletSelectionInquiry(report.replace("select floor","select panel")),undefined);
  assert.equal(outletSelectionInquiry(report.replace("Air blows","If air blows")),undefined);
});
