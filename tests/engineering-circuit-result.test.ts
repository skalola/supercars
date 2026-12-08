import assert from "node:assert/strict";
import test from "node:test";
import {resolveCircuitRequest} from "../modules/mechanic-intelligence/domain/circuit-request-result";
import {resistorTopology} from "../modules/mechanic-intelligence/domain/resistor-topology";
import {circuitMeasurementGuidance} from "../modules/mechanic-intelligence/domain/circuit-measurement-guidance";

test("connectivity is independent of node names, order and individual ratings", () => {
  for (const role of ["OWNER","SHOP"] as const) {
    const parallel = "A 12 ohm resistor connects node X to node Y. A 24 ohm resistor connects node Y to node X. What is the equivalent resistance?";
    const actual = resolveCircuitRequest([parallel],role);
    assert.equal(actual?.calculations[0]?.op,"parallel");
    assert.equal(actual?.calculations[0]?.value,8);
    const chain = "A 12 ohm resistor connects node X to node Y. A 24 ohm resistor connects node Y to node Z. No other connection at that junction. What is the total resistance?";
    assert.equal(resolveCircuitRequest([chain],role)?.calculations[0]?.value,36);
    const ambiguous = chain.replace("No other connection at that junction.","A third wire connects at that junction.");
    assert.equal(resolveCircuitRequest([ambiguous],role)?.status,"MISSING_EVIDENCE");
    assert.equal(resolveCircuitRequest([parallel.replace("equivalent resistance","power in the first resistor")],role),undefined);
  }
  assert.equal(resistorTopology("They might be in parallel."),undefined);
});

test("a missing observation and a changed condition have specific answers without calculated watts", () => {
  const changed = resolveCircuitRequest(["The heater had 0.25 A. We changed the test load. Later it showed 2 V. What electrical power was it using?"],"SHOP");
  assert.equal(changed?.status,"MISSING_EVIDENCE");
  assert.match(changed?.detail ?? "",/different conditions/);
  assert.equal(changed?.calculations.length,0);
  const missing = resolveCircuitRequest(["The pump bench showed 1.5 A. How many watts?"],"OWNER");
  assert.match(missing?.detail ?? "",/voltage across/);
  assert.equal(resolveCircuitRequest(["My coolant was 95 °C. What power steering fluid does it use?"],"OWNER"),undefined);
});

test("supplied resistor specifications cannot suppress a real ohmmeter safety precaution", () => {
  const action = ["I connected an ohmmeter to the live blower motor circuit with two resistors in series. What is the total resistance?"];
  assert.equal(resolveCircuitRequest(action,"OWNER"),undefined);
  assert.match(circuitMeasurementGuidance(action)?.title ?? "",/resistance was measured/);
});

test("electrical readings retain the speed setting or operating rpm of their own sample", () => {
  for (const role of ["OWNER", "SHOP"] as const) {
    for (const [first, second] of [["on medium speed", "on low speed"], ["at 840 rpm", "at 1600 rpm"]]) {
      const inquiry = `The pump measured 8 V ${first}. It drew 3 A ${second}. What was its electrical power?`;
      const result = resolveCircuitRequest([inquiry], role);
      assert.equal(result?.status, "MISSING_EVIDENCE");
      assert.equal(result?.calculations.length, 0);
      const matched = inquiry.replace(second, first);
      assert.equal(resolveCircuitRequest([matched], role)?.status === "MISSING_EVIDENCE", false);
    }
  }
});

test("a common supply needs a common direct return before reducing parallel elements", () => {
  const source = "The supply feed branches to both elements. The resistances are 40 ohms and 60 ohms.";
  const request = "What resistance does the supply see?";
  for (const role of ["OWNER", "SHOP"] as const) {
    assert.equal(resolveCircuitRequest([source + " " + request], role)?.status, "MISSING_EVIDENCE");
    const complete = source + " Both returns connect directly to the negative terminal. " + request;
    assert.equal(resolveCircuitRequest([complete], role)?.calculations[0]?.value, 24);
  }
});

test("a protection rating cannot be substituted for measured current in the power equation", () => {
  const question = "The pump had 20 V. Its breaker is rated at 7 A. Does that establish DC power in watts? What would?";
  for (const role of ["OWNER", "SHOP"] as const) {
    const invalid = resolveCircuitRequest([question], role);
    assert.equal(invalid?.status, "MISSING_EVIDENCE");
    assert.equal(invalid?.calculations.length, 0);
    assert.match(invalid?.detail ?? "", /current through the same load/i);
  }
});

test("an additional run leaves the original matched power retrievable only when requested", () => {
  const original = "On the first cool run I logged 9 V across the fan and 2 A through it.";
  for (const role of ["OWNER", "SHOP"] as const) {
    const result = resolveCircuitRequest([original, "On a new run it drew 4 A. For the original run, what power in watts should I record?"], role);
    assert.equal(result?.calculations[0]?.value, 18);
    assert.deepEqual(result?.calculations[0]?.args, ["q0", "q1"]);
    const unknown = resolveCircuitRequest([original, "On a new run it drew 4 A. What power in watts should I record?"], role);
    assert.equal(unknown?.status, "MISSING_EVIDENCE");
  }
});
