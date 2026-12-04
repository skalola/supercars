import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const bench = "Torque converter stator bench check. ";
const replay = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;

test("a directional check distinguishes loss of reaction, binding and normal overrun", () => {
  const free = replay(bench, "With the specified race held, it turns freely in both directions.");
  assert.match(free.title, /failure to hold/);
  assert.match(free.detail, /multiplication/);
  assert.ok(free.sources.some(link => link.href.includes("6f35")));
  const locked = replay(bench + "It won't turn in either direction.");
  assert.match(locked.title, /failure to freewheel/);
  assert.match(locked.detail, /drag/);
  const hypothetical = replay(bench + "What if it locks both ways?");
  assert.match(hypothetical.title, /would mean/);
  assert.match(hypothetical.detail, /drag/);
  assert.match(replay("What happens if a torque converter stator fails to hold?").detail, /multiplication/);
  assert.match(replay("What happens if a torque converter stator stays locked?").detail, /heat/);
  const normal = replay(bench + "It holds in the specified holding direction and turns freely in the specified overrun direction.");
  assert.match(normal.title, /match the specified stator check/);
});

test("an ambiguous direction, hypothetical finding or conflicting report cannot establish failure", () => {
  for (const text of [
    "It turns clockwise.", "It never spins in both directions.",
    "It spins both ways or locks both ways.", "It turns in both directions. It locks both ways.",
    "Does the inner race turn both ways?", "Which fault fits? A) It spins both ways B) It locks both ways",
  ]) {
    const answer = replay(bench + text);
    assert.doesNotMatch(answer.title, /failure|match the specified/);
    assert.ok(answer.question);
  }
});

test("road complaints and recorded stall speed lead to a discriminating check", () => {
  const launch = replay("Can a torque converter cause weak launch?");
  assert.match(launch.title, /could explain a weak launch/);
  assert.match(launch.nextChecks!.join(" "), /engine output.*starting gear/);
  const cruise = replay("Torque converter stator: launch is normal but it loses power at highway speeds.");
  assert.match(cruise.title, /could explain drag/);
  const stall = replay("Torque converter stall speed was 1600 rpm. Does that prove a bad stator?");
  assert.match(stall.question!, /range.*engine output/);
  assert.equal(stall.showParts, undefined);
});

test("other components, TCC slip and urgent reports preserve the appropriate route", () => {
  const slip = replay("Torque converter, engine speed 1890 rpm and turbine speed 1850 rpm in the same sample. What is slip?");
  assert.match(slip.title, /40 rpm/);
  for (const answer of [replay("The alternator stator spins both ways."), replay(bench, "The pulley spins both ways."), replay("Fixed stator torque converter spins both ways.")]) {
    assert.ok(!answer.sources.some(s => s.href.includes("sonnax-converter") || s.href.includes("6f35")));
    assert.doesNotMatch(answer.title, /failure to hold/);
  }
  assert.equal(replay(bench + "It spins both ways. Now the brake pedal goes to the floor.").urgency, "IMMEDIATE");
});
