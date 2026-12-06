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
