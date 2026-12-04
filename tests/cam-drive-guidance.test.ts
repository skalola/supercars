import test from "node:test";
import assert from "node:assert/strict";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const observed = "Timing chain tensioner at maximum extension: 6 visible splines.";
const limit = "The manual says replace at 6 or more visible splines.";
const result = /count of \d+ (?:meets|is below) the supplied replacement threshold/;

test("compares an explicitly inclusive chain wear threshold at the prescribed position", () => {
  assert.match(reply(observed, limit).detail, /count of 6 meets/);
  assert.match(reply(observed.replace("6", "9"), limit).detail, /count of 9 meets/);
  assert.match(reply(observed, limit.replace("6", "8")).detail, /count of 6 is below/);
  assert.match(reply(observed, "Correction: at maximum extension 4 visible splines. " + limit).detail, /count of 4 is below/);
  assert.doesNotMatch(reply(observed, "Correction: the extension position is unknown. " + limit).detail, result);
  assert.doesNotMatch(reply(observed.replace("at maximum", "short of maximum"), limit).detail, result);
  assert.doesNotMatch(reply("Bank 1 " + observed, "Bank 2: " + limit).detail, result);
});

test("requires measured values and compatible inspection methods", () => {
  for (const proposed of ["Should I replace at 6 or more visible splines?", "Do not replace at 6 or more visible splines.",
    "The limit is 6 mm.", "Another engine: " + limit, "Replace above 6 visible splines.",
    "A) Replace at 6 or more visible splines. B) Replace at 8 or more visible splines.", limit + " " + limit]) {
    assert.doesNotMatch(reply(observed, proposed).detail, result, proposed);
  }
  for (const count of ["5 or 6 visible splines", "6.5 visible splines", "maybe 6 visible splines", "6 visible splines?"]) {
    assert.doesNotMatch(reply("Timing chain tensioner fully extended: " + count + ". " + limit).detail, result, count);
  }
  assert.match(reply("Compare timing chain spline counts to a measuring tensioner in mm.").detail, /different method/);
  assert.match(reply("Wear on my cam sprocket.").detail, /pitting/);
  assert.match(reply("The timing chain guide rail broke.").detail, /missing material.*oil pan/);
});

test("distinguishes belt and gear drive mechanisms and preserves urgent guidance", () => {
  assert.match(reply("The timing belt has a frayed edge.").detail, /alignment/);
  assert.match(reply("Timing belt with stripped teeth.").detail, /keep the engine off.*seized bearing/);
  assert.match(reply("My wet timing belt is oily.").detail, /designed to run in the approved oil/);
  assert.match(reply("Cam drive wear inspection?", "Gears.").detail, /backlash|indicator travel/i);
  assert.match(reply("Checking backlash on a gear-driven camshaft.").detail, /specified tooth and gear pair/);
  assert.equal(reply("Timing chain rattle with P0016 at startup.").urgency, "IMMEDIATE");
  assert.doesNotMatch(reply("The serpentine belt has edge wear.").detail, /timing belt|spline count/);
  const task = aseTaskCoverage().topics.flatMap(section => section.tasks).find(task => task.id === "A1.B.11");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 7);
});
