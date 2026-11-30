import assert from "node:assert/strict";
import test from "node:test";
import { vehicleTrimOptions, vehicleYearOptions } from "../lib/makes/vehicle-selector-options";

test("year options use catalog ranges and sort newest first", () => {
  assert.deepEqual(vehicleYearOptions({ productionStartYear: 2019, productionEndYear: 2021, years: null, variants: [] }, 2027), { years: [2021, 2020, 2019], catalogBacked: true });
  assert.deepEqual(vehicleYearOptions({ productionStartYear: null, productionEndYear: null, years: "2020–2022", variants: [] }, 2027).years, [2022, 2021, 2020]);
  assert.equal(vehicleYearOptions({ productionStartYear: null, productionEndYear: null, years: null, variants: [] }, 2027).catalogBacked, false);
});

test("trim options exclude entries outside the selected year and sort labels", () => {
  const trims = [
    { id: "ex", name: "EX", productionStartYear: 2020, productionEndYear: 2021 },
    { id: "sport", name: "Sport", productionStartYear: 2021, productionEndYear: 2022 },
    { id: "base", name: "Base", productionStartYear: null, productionEndYear: null },
  ];
  assert.deepEqual(vehicleTrimOptions(trims, 2020).map(({ id }) => id), ["base", "ex"]);
  assert.deepEqual(vehicleTrimOptions(trims, 2022).map(({ id }) => id), ["base", "sport"]);
});
