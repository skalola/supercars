import assert from "node:assert/strict";
import test from "node:test";
import fixture from "../examples/mechanic-training/actuator-capture-v1.json";
import notes from "../examples/mechanic-training/actuator-note-source-v1.json";
import { actuatorCapture, assessActuatorCapture } from "../modules/mechanic-intelligence/domain/actuator-capture";
import { reviewActuatorNote } from "../modules/mechanic-intelligence/domain/actuator-note";

const capture = actuatorCapture.parse(fixture.capture);
const [sensor, mirror, physical] = capture.samples;
const earlier = "2026-12-04T12:00:00.050Z";
const assess = (samples: typeof capture.samples, question = capture.question) => assessActuatorCapture(actuatorCapture.parse({ ...capture, samples, question }));

test("partner channels preserve shared origins, independent observations and scope", () => {
  assert.equal(assess([sensor, mirror]).decision, "INDEPENDENT_REFERENCE");
  assert.deepEqual(assess([sensor, mirror]).origins, [sensor.originId]);
  assert.ok(assess([sensor, mirror]).facts.includes("MIRROR"));
  assert.ok(!assess([sensor, sensor]).facts.includes("MIRROR"));
  assert.equal(assess([sensor, { ...mirror, originId: "second-sensor" }]).decision, "INDEPENDENT_REFERENCE");
  assert.equal(assess(capture.samples).decision, "RECONCILE_FEEDBACK");
  assert.deepEqual(assess(capture.samples), assess([...capture.samples].reverse()));
  assert.equal(assess([sensor, { ...physical, position: sensor.position }]).decision, "RESPONSE_CORROBORATED");
  const older = assess([sensor, { ...physical, at: earlier }]);
  assert.match(older.followUp!, /align/);
  assert.equal(older.excludedSamples, 1);
  const other = assess([sensor, { ...physical, actuatorId: "exhaust-runner" }]);
  assert.equal(other.decision, "INDEPENDENT_REFERENCE");
  assert.equal(other.excludedSamples, 1);
  assert.match(assess([physical]).followUp!, /sensor reading/);
  assert.match(assess([{ ...sensor, at: earlier }]).followUp!, /capture time/);
  assert.match(assess([{ ...sensor, position: undefined }, physical]).followUp!, /common position scale/);
  assert.match(assess([sensor, { ...physical, position: { scaleId: "motor-shaft", state: "open" } }]).followUp!, /scale/);
  assert.equal(assess([sensor, { ...mirror, position: physical.position }, physical]).decision, "CLARIFY_EVENT");
  assert.equal(assess([sensor], "TIMING").decision, "CAPTURE_TIME_TRACE");
  assert.match(assess([sensor, { ...sensor, at: earlier }], "TIMING").followUp!, /recorded trace/);
  assert.equal(assess([sensor], "FACTORY_LIMIT").decision, "NEED_SERVICE_INFORMATION");
  const unknown = assess([{ ...sensor, originId: null, role: "UNKNOWN", position: undefined }]);
  assert.equal(unknown.decision, "IDENTIFY_SOURCES");
  assert.ok(unknown.followUp);
});

test("shared-clock observations retain their original precision when selecting one instant", () => {
  for (const fraction of ["123", "123456", "123456789"]) {
    const at = `2026-12-04T12:00:00.${fraction}Z`;
    const review = (physicalAt: string) => assessActuatorCapture(actuatorCapture.parse({ ...capture, at,
      samples: [{ ...sensor, at }, { ...physical, at: physicalAt, position: sensor.position }] }));
    assert.equal(review(at).decision, "RESPONSE_CORROBORATED");
    const adjacent = review(at.slice(0, -2) + "0Z");
    assert.equal(adjacent.decision, "CLARIFY_EVENT");
    assert.equal(adjacent.selectedSamples, 1);
    assert.equal(adjacent.excludedSamples, 1);
    assert.match(adjacent.followUp!, /align/);
  }
  const at = "2026-12-04T12:00:00.123000Z";
  const mixed = assessActuatorCapture(actuatorCapture.parse({ ...capture, at, samples: [
    { ...sensor, at }, { ...physical, at: "2026-12-04T12:00:00.123Z", position: sensor.position },
  ] }));
  assert.equal(mixed.selectedSamples, 1);
  assert.equal(mixed.decision, "CLARIFY_EVENT");
  for (const invalid of ["2026-12-04 12:00:00.123456", "2026-12-04T12:00:00.12Z", "2026-12-04T12:00:00.1234567890Z",
    "2026-02-30T12:00:00.123456Z"]) {
    assert.equal(actuatorCapture.safeParse({ ...capture, at: invalid }).success, false);
    assert.equal(actuatorCapture.safeParse({ ...capture, samples: [{ ...sensor, at: invalid }] }).success, false);
  }
});

test("invalid records cannot relabel the same origin as an independent observation", () => {
  for (const samples of [
    [sensor, { ...physical, originId: sensor.originId }], [sensor, { ...mirror, channelId: sensor.channelId, originId: "another" }],
    [{ ...physical, method: undefined }], [{ ...sensor, method: "DIRECT_VISUAL" }], [{ ...sensor, originId: null }],
    [{ ...sensor, at: "12:00" }], [{ ...sensor, position: { value: 13, unit: "degrees" } }], Array(25).fill(sensor),
  ]) assert.equal(actuatorCapture.safeParse({ ...capture, samples }).success, false);
});

test("individual technician notes yield advisory roles or a focused question", () => {
  assert.equal(reviewActuatorNote("The same position sensor reported closed again.").suggestedRole, "SENSOR");
  assert.equal(reviewActuatorNote("I directly observed the scope waveform rise.").suggestedRole, "UNKNOWN");
  for (const item of notes) {
    const result = reviewActuatorNote(item.note);
    assert.equal(result.suggestedRole, item.role, item.id);
    assert.equal(result.note, item.note);
    assert.ok(result.followUp.endsWith("?"));
  }
});

test("requested and physical states compare only within one entity, scale and instant", () => {
  for (const actuatorId of ["evap-valve", "clutch-piston", "heater-door", "relay-armature"]) {
    const target = { ...sensor, actuatorId, role: "TARGET" as const };
    const actual = { ...physical, actuatorId };
    const run = (samples: typeof capture.samples) => assessActuatorCapture(actuatorCapture.parse({ ...capture, actuatorId, samples }));
    for (const samples of [[target, actual], [actual, target]]) {
      assert.equal(run(samples).commandComparison?.agrees, false);
    }
    assert.equal(run([target, { ...actual, position: target.position }]).commandComparison?.agrees, true);
    assert.equal(run([target, { ...actual, at: earlier }]).commandComparison, undefined);
    assert.equal(run([target, { ...actual, position: { scaleId: "unrelated", state: "open" } }]).commandComparison, undefined);
    assert.equal(run([target, actual, { ...actual, position: target.position }]).commandComparison, undefined);
    assert.equal(run([target]).commandComparison, undefined);
  }
});
