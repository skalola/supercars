import assert from "node:assert/strict";
import test from "node:test";
import { controlInvestigationInput, scopeSinglePathControlThread } from "../modules/mechanic-intelligence/domain/control-investigation-strategy";

const objective = "Which stage needs independent verification?";
const setup = "In the same operating point, the fixture uses an active-high single-path linkage.";
const command = "The activation command was present.";
const feedback = "Feedback signal was absent.";
const response = "Independently measured response was present.";
const drive = "Drive at the actuator was present.";

test("reuses control-domain evidence aliases and permits historical repeats of one objective", () => {
  for (const fixture of [
    [setup, command, `${feedback} ${objective}`, `${response} ${objective}`, `${drive} ${objective}`],
    ["This is the same test of a non-inverting single-path motor arm, command is active.",
      `${drive} ${objective}`, `${response} ${objective}`, `${feedback} ${objective}`],
  ]) {
    const scoped = scopeSinglePathControlThread(fixture);
    assert.ok(scoped);
    assert.equal(scoped.match(/\?/g)?.length, 1);
    assert.deepEqual(controlInvestigationInput([scoped]), { drive: true, response: true, feedback: false });
  }
});

test("declines a different objective, unrelated report, unsupported premise and duplicate evidence", () => {
  for (const history of [
    [setup, command, `${feedback} Where does the signal stop?`, `${response} ${objective}`],
    [setup, command, "My engine oil was low.", `${feedback} ${objective}`],
    [setup, command, `${feedback} ${response} Why is the engine smoking? ${objective}`],
    [setup, command, `${feedback} ${objective}`, `${feedback} ${objective}`],
    [setup, command, "During a different test the drive at the actuator was present.", `${feedback} ${objective}`],
    [setup.replace("active-high", "active-low"), command, `${feedback} ${objective}`],
  ]) assert.equal(scopeSinglePathControlThread(history), undefined);
});

test("shared preparation retains the unmodified safety history across scoped strategy use", async () => {
  const { prepareSharedInquiry } = await import("../lib/mechanic-assistant/prepare-shared-inquiry");
  process.env.MECHANIC_PROCEDURAL_REUSE = "1";
  process.env.MECHANIC_KNOWLEDGE_GRAPH = "0";
  const turns = [setup, command, `${feedback} ${objective}`, `${response} ${objective}`];
  for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const trial = await prepareSharedInquiry(turns, audience);
    assert.deepEqual(trial.safetyObservations, turns);
    assert.deepEqual(controlInvestigationInput(trial.input?.observations ?? []), { response: true, feedback: false });
    const unsafe = await prepareSharedInquiry([...turns, "Now the brake pedal drops to the floor and I can't stop the car."], audience);
    assert.equal(unsafe.guidance.urgency, "IMMEDIATE");
    assert.equal(unsafe.input, null);
  }
});
