import assert from "node:assert/strict";
import test from "node:test";
import { evaluatePartFitment, type FitmentAssertion, type FitmentPart } from "../modules/parts-intelligence/domain/fitment";

const vehicle = {
  makeId: "make-1", makeName: "Ferrari", makeSlug: "ferrari",
  modelId: "model-1", modelName: "458 Italia", modelSlug: "458-italia",
  year: 2012, variant: "Italia", match: "EXACT" as const,
};

function part(assertions: FitmentAssertion[]): FitmentPart {
  return { id: "part-1", name: "Filter", partNumber: "A1", assertions };
}

function assertion(overrides: Partial<FitmentAssertion> = {}): FitmentAssertion {
  return {
    id: "fit-1", outcome: "COMPATIBLE", makeId: "make-1", modelId: "model-1",
    yearStart: 2010, yearEnd: 2015, variant: "Italia", engine: null, transmission: null,
    drivetrain: null, confidence: "VERIFIED", source: "OEM catalog", ...overrides,
  };
}

test("fitment becomes verified only with a complete trusted matching assertion", () => {
  assert.equal(evaluatePartFitment({ vehicle, part: part([assertion()]) }).status, "VERIFIED_COMPATIBLE");
});

test("missing vehicle attributes produce conditional compatibility", () => {
  const result = evaluatePartFitment({ vehicle, part: part([assertion({ transmission: "DCT" })]) });
  assert.equal(result.status, "CONDITIONALLY_COMPATIBLE");
  assert.deepEqual(result.unresolvedAttributes, ["transmission"]);
});

test("positive-record mismatch is unknown, not falsely incompatible", () => {
  const result = evaluatePartFitment({ vehicle, part: part([assertion({ variant: "Spider" })]) });
  assert.equal(result.status, "INSUFFICIENT_INFORMATION");
});

test("only an explicit exclusion produces incompatible", () => {
  const result = evaluatePartFitment({ vehicle, part: part([assertion({ outcome: "INCOMPATIBLE" })]) });
  assert.equal(result.status, "INCOMPATIBLE");
});

test("applies a catalog exclusion only to its qualified configuration", () => {
  const exclusion = assertion({ id: "convertible-only", outcome: "INCOMPATIBLE", variant: "Spider" });
  const catalog = part([assertion({ variant: null }), exclusion]);
  assert.equal(evaluatePartFitment({ vehicle, part: catalog }).status, "VERIFIED_COMPATIBLE");
  assert.equal(evaluatePartFitment({ vehicle: { ...vehicle, variant: "Spider" }, part: catalog }).status, "INCOMPATIBLE");
  const unresolved = evaluatePartFitment({ vehicle: { ...vehicle, variant: null }, part: catalog });
  assert.equal(unresolved.status, "INSUFFICIENT_INFORMATION");
  assert.deepEqual(unresolved.unresolvedAttributes, ["variant"]);
  const undated = evaluatePartFitment({ vehicle: { ...vehicle, year: null }, part: part([assertion()]) });
  assert.equal(undated.status, "CONDITIONALLY_COMPATIBLE");
  assert.deepEqual(undated.unresolvedAttributes, ["year"]);
});
