import assert from "node:assert/strict";
import test from "node:test";
import { advanceDiagnosticInvestigation, replayDiagnosticInvestigation, replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

test("conversation routing isolates concerns and retains a reported vehicle across subjects", () => {
  const notes = ["2018 Honda Civic. P0420.", "Oil leak in front right.", "The door lock won't open."];
  const oil = replayMechanicConversation(notes.slice(0, 2), {});
  assert.match(oil?.guidance.title ?? "", /trace the oil leak/i);
  assert.deepEqual(oil?.state.vehicle, { makeSlug: "honda", modelSlug: "civic", year: 2018 });
  assert.equal(oil?.observations.length, 1);
  assert.match(replayMechanicConversation(notes, {})?.guidance.title ?? "", /door-lock command/);
  const returned = replayMechanicConversation([...notes, "Back to P0420. The monitor is not ready."], {});
  assert.deepEqual(returned?.observations, [notes[0], "Back to P0420. The monitor is not ready."]);
  const switched = replayMechanicConversation([...notes, "2019 Toyota Camry. How does an alternator work?"], {});
  assert.equal(switched?.state.vehicle.makeSlug, "toyota");
  assert.equal(switched?.observations.length, 1);
  assert.match(switched?.guidance.detail ?? "", /12-volt battery/);
  const obscure = replayMechanicConversation([notes[0], "My car makes a hollow hoot at low speed."], {});
  assert.equal(obscure?.observations.length, 1);
  assert.doesNotMatch(obscure?.guidance.title ?? "", /P0420/);
});

test("an overnight 12-volt investigation advances from distinct reported tests and pauses on contradictions", () => {
  const symptom = "My battery dies overnight.";
  const prior = [symptom, "The battery load test passed."];
  assert.equal(replayMechanicConversation(prior, {})?.guidance.question, "What did the charging-system test show?");
  for (const unclear of ["I think the charging system passed.", "If the charging system passed.", "The traction battery passed."]) {
    assert.equal(replayMechanicConversation([...prior, unclear], {})?.guidance.question, "What did the charging-system test show?");
  }
  const bothPassed = [...prior, "The charging system passed."];
  assert.match(replayMechanicConversation(bothPassed, {})?.guidance.nextChecks?.[0] ?? "", /ask for a parked-current test/i);
  const conflict = [...bothPassed, "The charging system failed."];
  const clarification = replayMechanicConversation(conflict, {});
  assert.equal(clarification?.guidance.question, "What did the latest charging-system test show?");
  assert.deepEqual(clarification?.guidance.nextChecks, []);
  const failed = [...conflict, "I retested the charging system: it failed."];
  assert.match(replayMechanicConversation(failed, {})?.guidance.nextChecks?.[0] ?? "", /charging-system test printout/);
  assert.match(replayMechanicConversation([...failed, "Correction: the charging system passed."], {})?.guidance.nextChecks?.[0] ?? "", /ask for a parked-current test/i);
  assert.equal(replayMechanicConversation([...failed, "Smoke coming from the battery."], {})?.guidance.urgency, "IMMEDIATE");
  const unrelated = "The door lock won’t open.";
  assert.deepEqual(replayMechanicConversation([...failed, unrelated], {})?.observations, [unrelated]);
});

test("coolant loss follows a reported pressure-test outcome without inferring a leak from a number", () => {
  const issue = "My car keeps losing coolant.";
  for (const observation of ["The pressure test dropped 2 psi.", "The oil pressure test failed.", "Did the pressure test fail?", "The reservoir cap pressure test failed."]) {
    assert.match(replayMechanicConversation([issue, observation], {})?.guidance.nextChecks?.[0] ?? "", /system and cap for leaks/);
  }
  const passed = [issue, "The cooling system pressure test held pressure."];
  assert.match(replayMechanicConversation(passed, {})?.guidance.nextChecks?.[0] ?? "", /test covered the conditions/);
  const conflict = [...passed, "The cooling system pressure test failed."];
  assert.match(replayMechanicConversation(conflict, {})?.guidance.question ?? "", /latest pressure test/);
  const failed = [...conflict, "Retest: the pressure test did not hold pressure."];
  assert.match(replayMechanicConversation(failed, {})?.guidance.nextChecks?.[0] ?? "", /verify the pressure loss/);
  assert.equal(replayMechanicConversation(failed, {})?.guidance.showParts, undefined);
  assert.equal(replayMechanicConversation([...failed, "Steam coming from under the hood."], {})?.guidance.urgency, "IMMEDIATE");
});

test("diesel cold-start guidance distinguishes crank speed and keeps urgent signals first", () => {
  const initial = "My diesel is hard to start when cold.";
  const slow = [initial, "It cranks very slowly."];
  assert.match(replayMechanicConversation(slow, {})?.guidance.title ?? "", /starting circuit first/);
  assert.match(replayMechanicConversation([initial, "It stays silent."], {})?.guidance.title ?? "", /starting circuit first/);
  assert.match(replayMechanicConversation([initial, "It never cranks normally."], {})?.guidance.question ?? "", /crank slowly/);
  const conflict = [...slow, "It cranks normally."];
  assert.match(replayMechanicConversation(conflict, {})?.guidance.detail ?? "", /different cranking speeds/);
  const corrected = [...conflict, "Correction: It cranks normally."];
  assert.match(replayMechanicConversation(corrected, {})?.guidance.title ?? "", /diesel preheat and fuel delivery/);
  assert.equal(replayMechanicConversation([...corrected, "Smoke coming from the battery."], {})?.guidance.urgency, "IMMEDIATE");
  const unrelated = "The door lock won’t open.";
  assert.deepEqual(replayMechanicConversation([...corrected, unrelated], {})?.observations, [unrelated]);
});

test("rail pressure guidance requires a matched capture and units before advancing", () => {
  const initial = "My diesel rail pressure does not match the requested pressure.";
  const prior = [initial, "The readings were taken at different times."];
  for (const report of ["I think it was the same capture and both in bar.", "They use different units."]) {
    assert.match(replayMechanicConversation([...prior, report], {})?.guidance.question ?? "", /same capture/);
  }
  assert.match(replayMechanicConversation([initial, "They were from the same scan capture."], {})?.guidance.question ?? "", /same units/);
  const corrected = [...prior, "Correction: They were from the same scan capture and both in bar."];
  const result = replayMechanicConversation(corrected, {})?.guidance;
  assert.match(result?.detail ?? "", /reportedly cover the same event/);
  assert.equal(result?.question, undefined);
  assert.equal(result?.showParts, undefined);
  assert.match(replayMechanicConversation(["P0088"], {})?.guidance.title ?? "", /pressure above target/);
  assert.equal(replayMechanicConversation([...corrected, "My car is on fire."], {})?.guidance.urgency, "IMMEDIATE");
});

test("driveline vibration checks depend on the reported outcome and comparable speed and gear", () => {
  const issue = "The car vibrates under throttle.";
  const fade = [issue, "It goes away when I lift off."];
  assert.match(replayMechanicConversation(fade, {})?.guidance.question ?? "", /road speed and gear about the same/);
  const mismatched = [...fade, "Same speed, but I changed gears."];
  assert.match(replayMechanicConversation(mismatched, {})?.guidance.question ?? "", /road speed and gear about the same/);
  const matched = [...fade, "I was at about the same speed and gear."];
  assert.match(replayMechanicConversation(matched, {})?.guidance.nextChecks?.[0] ?? "", /driven shafts and joints/);
  const conflict = [...matched, "It still vibrates while coasting."];
  assert.match(replayMechanicConversation(conflict, {})?.guidance.question ?? "", /latest comparison/);
  const noSetup = [...conflict, "Retest: It still vibrates while coasting."];
  assert.match(replayMechanicConversation(noSetup, {})?.guidance.question ?? "", /road speed and gear about the same/);
  const retest = [...conflict, "Retest: It still vibrates while coasting at the same speed and gear."];
  const result = replayMechanicConversation(retest, {})?.guidance;
  assert.match(result?.nextChecks?.[0] ?? "", /inspect the tires and wheels/);
  assert.equal(result?.question, undefined);
  assert.equal(result?.showParts, undefined);
  assert.equal(replayMechanicConversation([...retest, "The dashboard says do not drive."], {})?.guidance.urgency, "IMMEDIATE");
});

test("an explicit scanner correction supersedes older readings and survives the bounded conversation", () => {
  const notes = ["2024 Honda Civic. U.S. market. EPS: U3000-50.", "SRS: U3000-49."];
  const conflicting = replayDiagnosticInvestigation(notes, {});
  assert.ok(conflicting);
  assert.match(conflicting.guidance.question ?? "", /same scan line/);
  assert.deepEqual(conflicting.guidance.vehicleReferences, []);
  const correctedLine = "Correction: EPS: u3000:49.";
  const corrected = advanceDiagnosticInvestigation(correctedLine, {}, conflicting);
  assert.equal(corrected.guidance.title, "u3000:49 — Electric power steering");
  assert.match(corrected.guidance.vehicleReferences?.[0]?.label ?? "", /24-006/);
  assert.equal(corrected.guidance.question, undefined);
  assert.equal(corrected.state.reports[0].text, notes[0]);

  const latest = replayDiagnosticInvestigation([...notes, correctedLine, ...Array.from({ length: 14 }, (_, i) => `Shop note ${i}`)], {});
  assert.equal(latest?.state.reports.length, 12);
  assert.ok(latest?.observations.includes(correctedLine));
  assert.match(latest?.guidance.vehicleReferences?.[0]?.label ?? "", /24-006/);

  const incomplete = advanceDiagnosticInvestigation("Correction: U3000-49.", {}, corrected);
  assert.deepEqual(incomplete.guidance.vehicleReferences, []);
  assert.match(incomplete.guidance.question ?? "", /Which control module/);
  const hazard = advanceDiagnosticInvestigation("I can't steer now.", {}, corrected);
  assert.equal(hazard.guidance.urgency, "IMMEDIATE");
  assert.equal(hazard.guidance.vehicleReferences, undefined);
});

test("an unavailable answer keeps relevant checks and yields to later safety guidance", () => {
  const initial = advanceDiagnosticInvestigation("I got code P0302.", {});
  assert.match(initial.guidance.question ?? "", /steady or flashing/);
  const unknown = advanceDiagnosticInvestigation("I’m not sure.", {}, initial);
  assert.equal(unknown.state.outstandingQuestion, undefined);
  assert.match(unknown.guidance.title, /P0302/);
  assert.deepEqual(unknown.guidance.nextChecks, initial.guidance.nextChecks);
  const noScanner = advanceDiagnosticInvestigation("I don't have a scanner.", {}, initial);
  assert.match(noScanner.guidance.nextChecks?.[0] ?? "", /exact dashboard message/);
  assert.deepEqual(noScanner.guidance.nextChecks?.slice(1), initial.guidance.nextChecks?.slice(1));
  assert.equal(noScanner.guidance.question, undefined);
  const hazard = advanceDiagnosticInvestigation("I'm not sure. The check-engine light is flashing now.", {}, noScanner);
  assert.equal(hazard.guidance.urgency, "IMMEDIATE");
  assert.equal(hazard.guidance.nextChecks, undefined);

  const warning = advanceDiagnosticInvestigation("A warning came on.", {});
  assert.ok(warning.guidance.question);
  const detailsUnknown = advanceDiagnosticInvestigation("I can't check right now.", {}, warning);
  assert.match(detailsUnknown.guidance.nextChecks?.[0] ?? "", /what you already observed/);
  assert.equal(detailsUnknown.guidance.question, undefined);
});

test("keeps early measurements past the recent-message window for a pending test", () => {
  const notes = [
    "My A/C blows warm.",
    "Driver center vent measured 8°C.",
    "I used a small thermometer.",
    "The car was parked.",
    "It was in the shade.",
    "These are the front outlets.",
    "Passenger center vent measured 59°F. Same test, same settings.",
  ];
  const turn = replayDiagnosticInvestigation(notes, { makeSlug: "honda", modelSlug: "civic", year: 2022 });
  assert.ok(turn);
  assert.equal(turn.state.reports.length, 7);
  assert.deepEqual(turn.state.activeVents.map(({ side, celsius, reportOrdinal }) => [side, celsius, reportOrdinal]),
    [["driver", 8, 2], ["passenger", 15, 7]]);
  assert.match(turn.guidance.detail, /warmer by about 7°C/);
  assert.match(turn.state.evidenceLinks[0] ?? "", /nhtsa/);
  assert.equal(turn.state.reports.at(-1)?.setup.vents.sameRun, true);
});

test("retains the earlier reading and distinguishes a correction from a retest", () => {
  const battery = replayDiagnosticInvestigation([
    "I replaced the battery last winter. My flooded 12V battery reads 12.1 V at the posts after it rested.",
    "Correction: 12700 mV at the battery posts with the engine off overnight.",
  ], {});
  assert.ok(battery);
  assert.equal(battery.state.reports[0].battery[0].volts, 12.1);
  assert.deepEqual(battery.state.reports[0].reportedRepairs, ["I replaced the battery last winter"]);
  assert.equal(battery.state.reports[1].measurementRevision?.mode, "CORRECTION");
  assert.deepEqual(battery.state.activeBattery.map(({ unit, volts, phase, location }) => [unit, volts, phase, location]),
    [["mV", 12.7, "rest", "BATTERY_POSTS"]]);
  const temps = replayDiagnosticInvestigation([
    "My A/C blows warm. Driver center vent measured 8°C.",
    "I retested both center vents. Driver vent 10°C, passenger vent 59°F. Same test with the same settings.",
  ], {});
  assert.equal(temps?.state.reports[1].measurementRevision?.mode, "RETEST");
  assert.equal(temps?.state.reports[0].vents[0].celsius, 8);
  assert.deepEqual(temps?.state.activeVents.map(({ celsius }) => celsius), [10, 15]);
});

test("keeps vehicle scopes separate, bounds the report window, and records scanner fields", () => {
  const original = { makeSlug: "honda", modelSlug: "civic", year: 2024 };
  const first = advanceDiagnosticInvestigation("My scanner shows u3000:49.", original);
  assert.deepEqual(first.state.reports[0].obd, [{ raw: "u3000:49", base: "U3000", detail: "49" }]);
  assert.ok(first.state.outstandingQuestion);
  const newer = advanceDiagnosticInvestigation("MCM: SPN 102 / FMI 18.", { makeSlug: "ford", modelSlug: "mustang" }, first);
  assert.equal(newer.state.reports.length, 1);
  assert.deepEqual(newer.state.reports[0].heavyDuty.map(({ label, value }) => [label, value]), [["SPN", 102], ["FMI", 18]]);

  const history = replayDiagnosticInvestigation(["My car is on fire", ...Array.from({ length: 14 }, (_, i) => `Witness note ${i}`)], {});
  assert.equal(history?.state.reports.length, 12);
  assert.equal(history?.state.reports[0].ordinal, 1);
  assert.equal(history?.state.reports.at(-1)?.ordinal, 15);
  assert.equal(history?.state.safety, "IMMEDIATE");
});

test("matching pending-test observations survive routine notes without attributing a part from a symptom alone", () => {
  const symptom = "I have P0302.";
  const setup = "The shop moved only the ignition coil.";
  const outcome = "The misfire moved to another cylinder.";
  const notes = Array.from({ length: 16 }, (_, i) => `Shop note ${i}`);
  const investigation = replayDiagnosticInvestigation([symptom, setup, outcome, ...notes], {});
  assert.equal(investigation?.state.reports.length, 12);
  assert.ok(investigation?.observations.includes(setup));
  assert.ok(investigation?.observations.includes(outcome));
  assert.match(investigation?.guidance.detail ?? "", /makes that coil a stronger suspect/);
  assert.equal(investigation?.guidance.showParts, undefined);

  const contradictory = replayDiagnosticInvestigation([symptom, setup, outcome, ...notes, "The misfire stayed on the same cylinder."], {});
  assert.match(contradictory?.guidance.question ?? "", /latest test/);
  assert.equal(contradictory?.guidance.showParts, undefined);

  const separate = replayMechanicConversation([symptom, setup, outcome, ...notes, "Separate issue: The door lock won't open."], {});
  assert.match(separate?.guidance.title ?? "", /door-lock command/);
  assert.equal(separate?.observations.includes(setup), false);
});
