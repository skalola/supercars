import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

function reply(text: string) {
  return replayMechanicConversation([text], {})!.guidance;
}

test("signed converter slip uses a contemporaneous turbine reading and the stated command", () => {
  const lock = "TCC commanded locked in a stable gear. The maximum slip is 30 rpm.";
  const sample = "Turbine speed: 1490 rpm, engine speed: 1520 rpm.";
  const read = reply(lock + " " + sample);
  assert.match(read.detail, /1520 − 1490 = 30 rpm.*within the supplied upper limit/i);
  assert.ok(read.sources[0].href.startsWith("https://"));
  assert.match(reply("TCC slip: turbine and engine speeds are 1710 and 1630 rpm.").detail, /1630 − 1710 = -80 rpm/);
  assert.match(reply("TCC commanded off. Slip limit 30 rpm. " + sample).detail, /pass\/fail comparison needs/i);
  assert.match(reply("TCC slip. " + sample + " The measurements were taken at different times.").question ?? "", /same scan sample/);
  assert.match(reply("TCC slip: engine speed: 1850 rpm, output shaft: 420 rpm.").question ?? "", /turbine/);
  assert.match(reply("TCC slip. Engine and turbine speeds are 1900 and 1820 rpm, then engine and turbine speeds are 2600 and 2590 rpm.").question ?? "", /same scan sample/);
  assert.equal(reply(lock + " " + sample + " Now the brake pedal goes to the floor.").urgency, "IMMEDIATE");
  const clarified = replayMechanicConversation(["TCC slip: engine 1700 rpm. What else do you need?",
    "Same instant: engine speed 1690 rpm and turbine speed 1600 rpm."], {})!.guidance;
  assert.match(clarified.detail, /1690 − 1600 = 90 rpm/);
  assert.doesNotMatch(reply("2016 sedan has a shudder. Could it be TCC slip?").title, /Confirm the readings/);
});

test("diameter differences distinguish clearance from excess and reject incompatible units", () => {
  assert.match(reply("Diametral clearance? Journal diameter 49.935 mm, bearing ID 49.995 mm.").detail, /= 0.06 mm/);
  const valve = "Valve guide bore 7.08 mm, valve stem 7.01 mm. Maximum clearance 0.05 mm.";
  assert.match(reply(valve + " How far above the limit is it?").title, /0.02 mm/);
  assert.match(reply("Valve guide bore 7 mm, stem 0.27 inches. What is the clearance?").question ?? "", /same units/);
  assert.match(reply("Bearing ID 48 mm, journal 49 mm. What is the clearance?").question ?? "", /diameter/);
  assert.match(reply("Valve guide bore 7 mm, stem 6.95 mm. What is radial clearance?").question ?? "", /diametral/);
});

test("indicator extrema from a full flywheel sweep can both be negative", () => {
  const report = "My flywheel indicator swept from -0.09 to -0.02 mm over one full turn. What is the runout?";
  assert.match(reply(report).detail, /= 0.07 mm/);
  assert.match(reply(report.replace("one full turn", "half a turn")).question ?? "", /full revolution/);
  assert.match(reply("Flywheel runout specification ranges from 0.01 to 0.06 mm over one revolution.").question ?? "", /readings/);
  const withoutShaft = "TCC slip: engine speed 1610 rpm. A) Turbine speed 1510 rpm B) 100 rpm C) 50 rpm D) 0 rpm";
  assert.match(reply(withoutShaft).question ?? "", /same scan sample/);
});

test("a bounded service observation establishes only what the supplied limits cover", () => {
  const fluid = "ATF level temperature range 30 to 42 C. Actual temperature 42 C.";
  assert.match(reply(fluid).title, /meets the supplied condition/);
  assert.match(reply(fluid.replace("42 C.", "42 F.")).question ?? "", /temperature/);
  assert.match(reply("Clutch pack clearance range 0.55 to 0.65 mm. Actual clearance 0.50 mm.").title, /0.05 mm below/);
  assert.doesNotMatch(reply("Brake fluid level temperature range 30 to 42 C. Actual temperature 65 C.").title, /level check|transmission/i);
});
