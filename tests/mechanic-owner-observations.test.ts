import assert from "node:assert/strict";
import test from "node:test";
import { MECHANIC_GENERAL_PROFILES } from "../modules/mechanic-intelligence/domain/assistant-profiles";
import { prepareVehicleReasoning } from "../modules/intelligence-orchestration/application/reason-about-vehicle";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";

const owner = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;

test("follows short owner answers about starting, engine sound, and noise timing", () => {
  for (const [turns, expected] of [
    [["My car won't start.", "Just one click.", "They stayed bright."], /starting-circuit test/],
    [["My car won't start.", "Just clicks.", "They went dark."], /battery and connections tested/],
    [["My car won't start.", "Silent.", "Dimmed."], /battery and connections tested/],
    [["My car shakes at idle.", "The engine sounds steady, it's the seat that shakes."], /vibration reaches the cabin/],
    [["My car shakes at idle.", "It sounds uneven."], /uneven idle first/],
    [["I hear a rattle.", "Only on cold starts.", "It fades after two seconds."], /first cold start/],
    [["I hear a ticking noise.", "On cold startup.", "It continues as it warms up."], /through warm-up/],
  ] as const) {
    for (let i = 1; i <= turns.length; i++) {
      const { guidance, input } = prepareVehicleReasoning(turns.slice(0, i), owner);
      assert.equal(input, null, turns[i - 1]);
      assert.doesNotMatch(guidance.question ?? "", /code|scanner/i);
      if (i === turns.length) {
        assert.match(guidance.title, expected);
        assert.equal(guidance.question, undefined);
      }
    }
    const investigation = replayMechanicConversation(turns, {})!;
    assert.deepEqual(investigation.observations, turns);
    assert.deepEqual(investigation.state.reports.map(report => report.text), turns);
  }
  const rotating = prepareVehicleReasoning(["My car won't start.", "It turns over."], owner);
  assert.match(rotating.guidance.nextChecks?.join(" ") ?? "", /controller sees engine speed/);
  assert.equal(rotating.input, null);
});

test("keeps uncertainty, hazards and separate inquiries distinct from short answers", () => {
  const opening = ["My car won't start.", "Just one click."];
  const unknown = prepareVehicleReasoning([...opening, "I didn't notice."], owner);
  assert.equal(unknown.guidance.question, undefined);
  assert.doesNotMatch(unknown.guidance.detail, /lights staying on|lights losing power/);
  for (const reply of ["They might have dimmed.", "The radio stayed on.", "They didn't go out.", "The dashboard lights never dimmed.", "Maybe the headlights went dark.", "Did the dashboard lights dim?"]) {
    const result = replayMechanicConversation([...opening, reply], {})!;
    assert.equal(result.state.reports.at(-1)?.clarified, undefined);
    assert.doesNotMatch(result.guidance.detail, /lights staying on|lights losing power/);
  }
  assert.equal(replayMechanicConversation(["They stayed bright."], {})?.state.reports[0].clarified, undefined);
  assert.equal(replayMechanicConversation([...opening, "New question: they stayed bright."], {})?.observations.length, 1);
  for (const turns of [[...opening, "They went dark. There's smoke coming from under the hood."],
    ["My car shakes at idle.", "Now the brake pedal goes to the floor."]]) {
    assert.equal(prepareVehicleReasoning(turns, owner).guidance.urgency, "IMMEDIATE");
  }
});

test("interprets an idle-quality answer alongside corroborating cabin vibration and preserves the report", () => {
  const turns = ["My car shakes at idle.", "It runs rough. I feel the vibration through my floor."];
  const reply = replayMechanicConversation(turns, {})!;
  assert.match(reply.guidance.title, /uneven idle first/i);
  assert.deepEqual(reply.observations, turns);
  const uncertain = replayMechanicConversation([turns[0], "It sounds smooth. Actually, I couldn't hear it."], {})!;
  assert.equal(uncertain.state.reports.at(-1)?.clarified, undefined);
});

test("distinguishes an observed dashboard from an unavailable one after a click-only start", () => {
  const start = "My car only makes one click and doesn't start.";
  const bright = prepareVehicleReasoning([start, "The dash lights stayed bright."], owner);
  assert.match(bright.guidance.title, /starting-circuit test/i);
  const unknown = prepareVehicleReasoning([start, "I could not tell whether the lights stayed on."], owner);
  assert.equal(unknown.guidance.question, undefined);
  assert.doesNotMatch(unknown.guidance.detail, /lights staying on|lights losing power/i);
});

test("keeps a click-only start, actual rotation and the time of a light observation separate", () => {
  const start = "My car won't start. All I hear is a click.";
  const ask = (...turns: string[]) => prepareVehicleReasoning(turns, owner).guidance;
  assert.match(ask(start, "The headlights were bright the whole time.").title, /starting-circuit test/i);
  assert.match(ask(start, "Before I tried starting, the headlights were bright.").question ?? "", /last attempt/i);
  assert.match(ask("My car won't start.", "The only sound I heard was clicking.").question ?? "", /dashboard lights/i);
  assert.doesNotMatch(ask("My car won't start. I didn't hear a single click.").detail, /you heard clicking/i);
  assert.doesNotMatch(ask("My car won't start. All I hear is a click. The engine cranks normally.").title, /electrical checks|starting-circuit test/i);
});

test("uses light loss timed to the start control even when engine motion is unknown", () => {
  const initial = "My car won't start. I pressed the start button and nothing happened.";
  const ask = (follow: string) => prepareVehicleReasoning([initial, follow], owner).guidance;
  assert.match(ask("The headlights went dark as I pressed it.").nextChecks?.join(" ") ?? "", /starting load|starting circuit/i);
  for (const other of ["The headlights went dark before I pressed it.", "The headlights went dark when I pressed the horn."]) {
    assert.doesNotMatch(ask(other).title, /supply during the start attempt/i);
  }
});
