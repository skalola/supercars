import assert from "node:assert/strict";
import test from "node:test";
import { spatialPressure } from "../modules/mechanic-intelligence/domain/spatial-pressure";

const question = "Does that localize the pressure drop to one duct section?";
const differential = "In the ventilation duct we measured a 35 Pa pressure drop with a differential manometer immediately upstream and downstream of the outlet screen at steady airflow.";

test("local matched taps scope a differential to the measured span without diagnosing its cause", () => {
  const result = spatialPressure([differential, question]);
  assert.match(result?.title ?? "", /across the bracketed duct section/);
  assert.match(result?.detail ?? "", /cannot distinguish expected loss, a restriction/);
});

test("remote taps do not identify the location of loss", () => {
  const result = spatialPressure([
    "We measured a 35 Pa pressure drop between the duct inlet and outlet during the same run.", question,
  ]);
  assert.match(result?.title ?? "", /remote taps.*more than one/i);
  assert.match(result?.nextChecks.join(" ") ?? "", /immediately upstream and downstream/);
});

test("compares signed static readings only under a shared reference and compatible units", () => {
  const paired = "In the duct we simultaneously recorded static pressure of -15 Pa upstream and -50 Pa downstream from taps immediately before and after the screen, using the same reference at steady airflow.";
  assert.match(spatialPressure([paired, question])?.title ?? "", /across the bracketed duct section/);
  for (const report of [
    paired.replace("same reference", "reference"),
    paired.replace("-50 Pa", "-50 mbar"),
    paired.replace("-50 Pa", "-5 Pa"),
  ]) assert.match(spatialPressure([report, question])?.title ?? "", /needs a matched tap pair/);
});

test("different conditions, a branch between ports, and non-duct work cannot prove localization", () => {
  const unmatched = differential.replace("with a differential manometer", "in different runs").replace("at steady airflow", "");
  assert.match(spatialPressure([unmatched, question])?.title ?? "", /needs a matched tap pair/);
  assert.match(spatialPressure([differential, "The duct readings were actually taken in different runs.", question])?.title ?? "",
    /needs a matched tap pair/);
  assert.match(spatialPressure([differential.replace("at steady airflow", "at steady airflow with a branch between the taps"), question])?.title ?? "",
    /needs a matched tap pair/);
  assert.match(spatialPressure([differential.replace("35 Pa", "-35 Pa"), question])?.title ?? "", /needs a matched tap pair/);
  assert.equal(spatialPressure([differential, "How do I remove the duct screen?" ]), undefined);
  assert.equal(spatialPressure(["We measured a 35 Pa drop in the fuel rail.", question]), undefined);
});
