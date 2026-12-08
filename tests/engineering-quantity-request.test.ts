import assert from "node:assert/strict";
import test from "node:test";
import { resolveQuantityRequest } from "../modules/mechanic-intelligence/domain/engineering-quantity-request";

for (const audience of ["OWNER", "SHOP"] as const) {
  const answer = (...turns: string[]) => resolveQuantityRequest(turns, audience);

  test(
    audience + " retains the requested display unit regardless of its position relative to a single reported value",
    () => {
      const a = answer(
        "The logging form is in millivolts. The bench transducer showed 1.28 V. Which value do I enter?",
      );
      assert.equal(a?.status, "VALIDATED");
      assert.match(a.title, /1280 mV/);
      assert.equal(a.calculations[0]?.value, 1280);
      assert.deepEqual(a.calculations[0]?.args, ["q0"]);
      const b = answer("The belt fixture showed roughly 35 mm. The field takes cm. What goes there?");
      assert.equal(b?.status, "VALIDATED");
      assert.match(b.title, /about|approx/i);
      assert.match(b.title, /3.5 cm/);
      const c = answer("The form asks for A. The only reading I have is 10 V. What should I enter?");
      assert.equal(c?.status, "MISSING_EVIDENCE");
      assert.deepEqual(c.calculations, []);
      assert.match(c.detail, /current/i);
      assert.equal(answer("It measures 2 bar. What failed?"), undefined);
      assert.equal(
        answer("The worksheet rejects kPa. The gauge read 2.2 bar. What should I record?")?.status === "VALIDATED",
        false,
      );
    },
  );

  test(audience + " converts an interval endpoint by endpoint and preserves affine temperature offsets", () => {
    const a = answer("The chamber temperature ranged from 14 to 23 °C. Express the interval in °F.");
    assert.equal(a?.status, "VALIDATED");
    assert.match(a.title, /57.2.*73.4.*°F/);
    assert.deepEqual(
      a.calculations.map((c) => c.value),
      [57.2, 73.4],
    );
    const b = answer("The seal travel lies between 25.4 mm and 50.8 mm. Report the range in in.");
    assert.equal(b?.status, "VALIDATED");
    assert.match(b.title, /1.*2.*in/);
    const c = answer("The pressure varied from 2.4 bar to 1.8 bar. What is this interval in kPa?");
    assert.notEqual(c?.status, "VALIDATED");
    const d = answer("Convert the allowed span from 10 mm to 20 ohm into cm.");
    assert.notEqual(d?.status, "VALIDATED");
  });

  test(audience + " tests the entire permitted interval and does not turn open bounds into a pass", () => {
    const a = answer(
      "Plunger travel measured 3.15 cm. Its allowable interval at the same test point is 27 mm to 30 mm. What is the verdict?",
    );
    assert.equal(a?.status, "VALIDATED");
    assert.match(a.title, /above|outside/i);
    assert.match(a.detail, /1.5 mm/);
    const b = answer(
      "A bench solenoid drew 202 mA. It is specified at 200 mA ± 3 mA on this fixture. Is the reading within tolerance?",
    );
    assert.equal(b?.status, "VALIDATED");
    assert.match(b.title, /within/i);
    const c = answer(
      "The oil gauge shows 179 kPa. The nominal target is 180 kPa. No permissible tolerance is supplied. Does it pass?",
    );
    assert.equal(c?.status, "MISSING_EVIDENCE");
    assert.match(c.detail, /tolerance|permissible/i);
    const d = answer(
      "The outlet measures 150 kPa. The inlet's allowed interval is 140 kPa to 160 kPa. Does the outlet pass?",
    );
    assert.notEqual(d?.status, "VALIDATED");
  });

  test(audience + " only uses active readings, and distinguishes missing or approximate values", () => {
    const a = answer(
      "The data form requires A. The motor drew 240 mA.",
      "Correction, it drew 420 mA. Which value should be entered?",
    );
    assert.equal(a?.status, "VALIDATED");
    assert.match(a.title, /0.42 A/);
    const b = answer(
      "The pressure was not measured. The permitted interval for this port is 25 kPa to 38 kPa. Is it within limits?",
    );
    assert.equal(b?.status, "MISSING_EVIDENCE");
    assert.match(b.detail, /measur/i);
    const c = answer(
      "The clearance is approximately 3.01 mm. The allowed range is 2.00 mm to 3.00 mm. Is it definitely out of tolerance?",
    );
    assert.equal(c?.status, "MISSING_EVIDENCE");
    assert.match(c.detail, /uncertainty|resolution|precision/i);
    const d = answer(
      "The guidance says normal steering effort is 3 N to 5 N. It measured 4 N. Is the car safe to drive?",
    );
    assert.equal(d, undefined);
  });
}

test("report-bound interval arithmetic distinguishes a measurement span from an allowed span", () => {
  const a = resolveQuantityRequest(
    [
      "The allowed movement range is 5 mm to 7 mm. The measured movement was between 6.5 mm and 7.2 mm. Is the whole measured range inside?",
    ],
    "OWNER",
  );
  assert.equal(a?.status, "VALIDATED");
  assert.match(a.title, /overlap|part|cross/i);
  assert.match(a.detail, /7.2.*7|7.*7.2/);
  const b = resolveQuantityRequest(
    ["The coolant reading was -5 °C to 4 °C on the stand. What is the equivalent temperature interval in °F?"],
    "SHOP",
  );
  assert.equal(b?.status, "VALIDATED");
  assert.deepEqual(
    b.calculations.map((c) => c.value),
    [23, 39.2],
  );
});

test("reporting cannot infer missing target or source from nearby unrelated readings", () => {
  const a = resolveQuantityRequest(
    [
      "Both gauges feed the worksheet in kPa. The inlet read 0.12 MPa; the return was 0.03 MPa. What belongs in the field?",
    ],
    "OWNER",
  );
  assert.notEqual(a?.status, "VALIDATED");
  const b = resolveQuantityRequest(
    [
      "The service panel marks one field psi and a second field kPa. The diagnostic gauge showed 0.07 MPa. What belongs in the field?",
    ],
    "OWNER",
  );
  assert.notEqual(b?.status, "VALIDATED");
  const c = resolveQuantityRequest(
    [
      "No actual current measurement was taken; the manual's example gives 240 mA. The worksheet requires A. What belongs there?",
    ],
    "SHOP",
  );
  assert.notEqual(c?.status, "VALIDATED");
});

test("shared trailing units survive compact measurement intervals and symmetric tolerances", () => {
  const a = resolveQuantityRequest(["The measured coolant interval was 40–60 °C. Express it in °F."], "OWNER");
  assert.deepEqual(
    a?.calculations.map((c) => c.value),
    [104, 140],
  );
  const b = resolveQuantityRequest(
    ["The transducer read 101 mV. The permissible value is 100 ± 2 mV. Does it pass?"],
    "SHOP",
  );
  assert.equal(b?.status, "VALIDATED");
  assert.match(b.title, /within/);
  assert.ok(b.request.observations.some((q) => q.unitInherited && q.original === "100"));
  const c = resolveQuantityRequest(
    ["The instrument reads 32 °F. The specified setting is 0 °C ± 1 °F. Does it pass?"],
    "SHOP",
  );
  assert.equal(c?.status, "VALIDATED");
  assert.match(c.title, /within/);
});

test("report conversions preserve the nominal, tolerance and both endpoints across temperature scales", () => {
  const a = resolveQuantityRequest(
    ["The controller specification is 95 °F ± 9 °F. Convert the tolerance interval to °C."],
    "SHOP",
  );
  assert.equal(a?.status, "VALIDATED");
  assert.match(a.title, /35 °C ± 5 Δ°C/);
  assert.match(a.detail, /30–40 °C/);
  const b = resolveQuantityRequest(["The chamber cycled from 0 °C to 10 °C. What is the width in °F?"], "OWNER");
  assert.equal(b?.status, "VALIDATED");
  assert.match(b.title, /18 Δ°F/);
  const c = resolveQuantityRequest(["The allowed cut dimension is 20 mm ± 0.1 mm. Express it in cm."], "OWNER");
  assert.equal(c?.status, "VALIDATED");
  assert.match(c.title, /2 cm ± 0.01 cm/);
  assert.match(c.detail, /1.99–2.01 cm/);
});

test("uncertainty crossing a limit survives a follow-up request for the endpoints", () => {
  const report = "A rod must be between 11 and 12 mm inclusive. We measured 11.1 mm with a possible error of plus or minus 0.3 mm. Is it in bounds? Give the endpoints.";
  for (const role of ["OWNER", "SHOP"] as const) {
    const result = resolveQuantityRequest([report], role);
    assert.match(result?.title ?? "", /partly outside/);
    assert.match(result?.detail ?? "", /10.8–11.4/);
  }
});
