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

test("quantifies a local loss from separate reports of simultaneous comparable readings", () => {
  const result = spatialPressure([
    "Simultaneous static pressure readings came from adjacent taps on the two faces of a guarded test cell. Upstream was 22 kPa gauge and downstream 19 kPa gauge.",
    "Which segment bears the pressure drop?",
  ]);
  assert.match(result?.detail ?? "", /3 kPa across the adjacent measurement points/);
  assert.match(result?.detail ?? "", /excessive.*require applicable evidence/);
});

test("a coordinated same-speed series localizes only the adjacent bracket", () => {
  const result = spatialPressure([
    "In the test duct, just ahead of the sleeve and in the supply plenum the pressure was 460 Pa gauge. Immediately after that sleeve it was 190 Pa, and at the outlet it remained 190 Pa, all at the same speed.",
    "Where is the pressure drop localized?",
  ]);
  assert.match(result?.detail ?? "", /270 Pa.*around the sleeve/);
});

test("a pressure-generating device that lies between the taps prevents a target-specific conclusion", () => {
  const result = spatialPressure([
    "Pressure taps were at the outlet of the reservoir cooler and upstream of the pump on that test system.",
    "Does this isolate the cooler pressure drop?",
  ]);
  assert.match(result?.detail ?? "", /intervening pressure-changing component/);
  assert.match(result?.nextChecks.join(" ") ?? "", /bracket the requested component directly/);
});

test("separate span, reference and reading records support only the measured differential", () => {
  const result = spatialPressure([
    "A guarded fluid manifold had synchronized pressure taps immediately before and after the screen. Both use the same gauge reference at steady flow.",
    "The tap before the screen read 57 kPa and the tap after it read 48 kPa. What pressure difference was measured, and does it prove blockage?",
  ]);
  assert.match(result?.detail ?? "", /9 kPa.*around the screen/);
  assert.match(result?.detail ?? "", /what caused it require applicable evidence/);
});

test("remote locations spanning intervening items do not isolate the target", () => {
  const result = spatialPressure([
    "The bench report records 51 kPa at a tap near the valve and 38 kPa at another tap past the cooler, after a branch and several turns.",
    "Can the difference be assigned to the cooler by itself?",
  ]);
  assert.match(result?.detail ?? "", /whole sampled span.*cannot assign/);
});

test("an unreferenced reading after a load change does not justify arithmetic attribution", () => {
  const result = spatialPressure([
    "A gauge read 51 kPa at the inlet before the load was applied. The outlet gauge read 37 kPa after the load changed. The second gauge's reference was not given.",
    "Does this establish a 14 kPa working drop?",
  ]);
  assert.match(result?.detail ?? "", /different load states.*reference for one gauge is unknown/);
  assert.match(result?.nextChecks.join(" ") ?? "", /simultaneous.*common documented reference/);
  assert.doesNotMatch(result?.detail ?? "", /14 kPa/);
});

test("direction and pressure reference bind across independent phrasing variants", () => {
  for (const pair of [
    "The upstream tap recorded 940 Pa. The downstream pickup showed 790 Pa.",
    "Downstream pressure was 790 Pa and upstream pressure was 940 Pa.",
    "The downstream port read 0.79 kPa. The upstream pickup showed 940 Pa.",
  ]) {
    const result = spatialPressure([
      "Simultaneous static taps directly bracketed one mesh plate. Both gauges referenced the same room air.",
      pair + " What drop did the test measure?",
    ]);
    assert.match(result?.detail ?? "", /150 Pa/);
  }
});

test("changing fan speed and a missing common zero prevent a numerical comparison", () => {
  const result = spatialPressure([
    "The upstream static reading was recorded before the blower changed speed. The downstream gauge was read once the faster speed settled. The report gives no common zero.",
    "Does subtracting these readings establish the filter pressure drop?",
  ]);
  assert.match(result?.detail ?? "", /speed change.*common gauge zero/);
  assert.match(result?.nextChecks.join(" ") ?? "", /simultaneous.*common documented reference/);
});

test("one measurement pair changes disposition with placement, event and reference", () => {
  const placement = "Ports directly upstream and downstream of the check valve measure only that span.";
  const data = "At the same instant under steady flow with a common gauge reference, the downstream port read 2 kPa and the upstream port read 5500 Pa.";
  const ask = "Can we assign the drop to the check valve alone?";
  assert.match(spatialPressure([placement, data, ask])?.detail ?? "", /3500 Pa.*check valve/);
  assert.equal(spatialPressure([placement, data, ask.replace("check valve", "air cleaner")]), undefined);
  assert.match(spatialPressure(["The ports span the strainer and the check valve.", data, ask])?.detail ?? "", /whole sampled span/);
  const shifted = "The upstream port read 5500 Pa before flow began. The downstream port read 2 kPa in a later loaded test with no verified common gauge reference.";
  assert.match(spatialPressure([placement,shifted,ask])?.detail ?? "", /different load states.*common gauge zero/);
});

test("signed differences follow port roles across order, unit and polarity", () => {
  const scope = "Static taps directly bracket the diffuser. Both use a common pressure reference under steady flow.";
  for (const delta of [-120, -20, 0, 15, 95]) {
    for (const reverse of [false,true]) {
      for (const scale of [1,1000]) {
        const pair = ["The upstream tap read 500 Pa", "The downstream tap read " + ((500-delta)/scale) + (scale === 1 ? " Pa" : " kPa")];
        const observation = (reverse ? pair.reverse() : pair).join(". ");
        const result = spatialPressure([scope, "Simultaneous readings. " + observation + ". What pressure difference did the test measure?"]);
        assert.ok(result?.detail.includes(delta + " Pa"), result?.detail);
        if (delta < 0) assert.match(result!.detail, /pressure rise/);
      }
    }
  }
});

test("different flow states and missing references block subtraction in either report order", () => {
  const data = ["Upstream pressure was 3 bar before flow began", "Downstream pressure was 1 bar during loaded flow"];
  for (const reverse of [false,true]) {
    const result = spatialPressure(["Pressure taps directly bracket the valve.", (reverse ? data.reverse() : data).join(". ") +
      ". No common pressure reference was recorded. What pressure difference is established?"]);
    assert.match(result?.detail ?? "", /different load states.*reference/);
    assert.doesNotMatch(result!.detail, /2 bar/);
  }
});

test("a reading followed by its endpoint preserves polarity and requires a shared reference", () => {
  const setup = "Static taps immediately before and after the baffle were read at the same instant with both gauges zeroed to room air.";
  for (const [after, before, expected] of [
    ["0.82", "1.03", /0.21 kPa/],
    ["1.03", "0.82", /pressure rise of 0.21 kPa/],
    ["1.03", "1.03", /readings are equal/],
  ] as const) {
    const report = "The technician recorded " + after + " kPa after the baffle and " + before + " kPa before the baffle.";
    assert.match(spatialPressure([setup, report, "What difference does that support?"])?.detail ?? "", expected);
    assert.doesNotMatch(spatialPressure([setup.replace("with both gauges zeroed to room air", ""), report, "What difference does that support?"])?.detail ?? "", /0.21 kPa|readings are equal/);
  }
});

test("matched load alone does not isolate one component inside a larger sampled span", () => {
  const result = spatialPressure([
    "One pressure gauge is near the source and one is beyond two fittings and a check valve. The readings span all components between those points under the same load.",
    "Can the pressure drop be attributed to the check valve alone?",
  ]);
  assert.match(result?.detail ?? "", /cannot assign its loss to one component/);
  assert.match(result?.nextChecks.join(" ") ?? "", /immediately upstream and downstream/);
});

test("tabular and narrative pressure notation are equivalent after unit normalization", () => {
  for (const readings of [
    "UPSTREAM: 3.10 kilopascals; DOWNSTREAM = 26 hectopascals.",
    "2.60 kPa at the downstream port and 31 mbar at the upstream tap.",
    "31 millibars at the upstream gauge; 2600 Pascals at the downstream gauge.",
  ]) {
    const setup = "The two static-pressure taps are immediately before and after a screen. They were read at the same instant and both gauges were zeroed to room air.";
    const result = spatialPressure([setup, readings, "What is the pressure drop?"]);
    assert.match(result?.detail ?? "", /500 Pa/);
  }
});

test("an identified bracket without a common event or zero returns specific missing evidence", () => {
  const setup = "The two pressure taps are immediately before and after the baffle. Upstream: 330 Pa. Downstream: 190 Pa.";
  const unbound = spatialPressure([setup, "What is the pressure drop?"]);
  assert.match(unbound?.detail ?? "", /same operating event.*common gauge zero/);
  assert.doesNotMatch(unbound?.detail ?? "", /140 Pa/);
  const timedOnly = spatialPressure([setup + " Both readings were taken at the same instant.", "What is the pressure drop?"]);
  assert.match(timedOnly?.detail ?? "", /common gauge zero/);
  assert.doesNotMatch(timedOnly?.detail ?? "", /same operating event/);
});

test("pressure readings followed by bare roles need explicit local and reference evidence", () => {
  const placement = "Synchronized, common-reference taps directly bracketed a screen at steady flow.";
  const readings = "The gauges read 73 kPa downstream and 84 kPa upstream.";
  const ask = "What pressure difference is supported across the screen?";
  assert.match(spatialPressure([placement, readings, ask])?.detail ?? "", /11 kPa/);
  assert.doesNotMatch(spatialPressure([placement.replace("common-reference", "independent"), readings, ask])?.detail ?? "", /11 kPa/);
  assert.doesNotMatch(spatialPressure([placement.replace("directly bracketed a screen", "were recorded at different points in the system"), readings, ask])?.detail ?? "", /11 kPa/);
});

test("a stopped-flow capture and restarted-flow capture with no zero log do not form a drop pair", () => {
  const result = spatialPressure([
    "The upstream static tap was recorded with the pump already stopped. The downstream gauge was read after the pump restarted. There is no gauge-zero record.",
    "Can these readings establish a pressure drop across that section?",
  ]);
  assert.match(result?.detail ?? "", /flow states.*common gauge zero/);
  assert.match(result?.nextChecks.join(" ") ?? "", /simultaneous.*same applied load, flow or command/);
});
