import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { selectMeasurementMethod } from "@/modules/mechanic-intelligence/domain/measurement-evidence-guidance";

test("measurement selection follows the requested decision and keeps wiring evidence scoped", () => {
  const harness = "The lamp harness was unplugged. We measured 12 V across the harness pins.";
  assert.equal(selectMeasurementMethod([harness + " Can this feed carry operating current?"]), "loadedCapacity");
  assert.equal(selectMeasurementMethod(["The lamp harness was not unplugged. We measured 12 V across the pins. Can this feed carry operating current?"]), undefined);
  assert.equal(selectMeasurementMethod(["The traction circuit is high-voltage.", harness + " Can this feed carry operating current?"]), undefined);
  assert.equal(selectMeasurementMethod(["What is the factory voltage-drop limit for the circuit? The shop has no vehicle information."]), "circuitLimit");
  const report = "The shop recorded 12 V relative to chassis and 11 V relative to battery negative.";
  assert.equal(selectMeasurementMethod([report + " Can this give the cable drop?"]), "voltageReference");
  assert.equal(selectMeasurementMethod([report.replace("chassis", "the negative battery post") + " Can this give the cable drop?"]), undefined);
});

test("timing and independent position requests select different evidence on the same report", () => {
  const report = "There is one timestamp and a position sensor reading in the trace after the command.";
  assert.equal(selectMeasurementMethod([report + " How long did the response take?"]), "responseTiming");
  assert.equal(selectMeasurementMethod([report + " How can the shop independently verify the indicated position?"]), "signalOrigin");
  assert.equal(selectMeasurementMethod([report + " How can I verify the tire size?"]), undefined);
  assert.equal(selectMeasurementMethod([report + " What is the delay? Which sensor failed?"]), undefined);
});

test("a correction discards the superseded reference and an immediate warning wins over meter guidance", () => {
  const revised = "The harness readings were 13 V relative to chassis and 12 V relative to battery negative. Correction: one reading was taken. What voltage drop is established?";
  assert.equal(selectMeasurementMethod([revised]), undefined);
  const emergency = replayMechanicConversation(["Smoke is pouring from the dashboard. The circuit is unplugged. What is the factory voltage drop limit?"], {});
  assert.equal(emergency?.guidance.urgency, "IMMEDIATE");
});
