import assert from "node:assert/strict";
import test from "node:test";
import { substitutionComparison } from "../modules/mechanic-intelligence/domain/substitution-comparison";

test("isolates what followed an exchanged article without declaring a component defect", () => {
  const result = substitutionComparison([
    "The vibration came from the left rear at 55 mph.",
    "We exchanged the wheels between the left rear and right rear.",
    "The vibration shifted to the right rear at 55 mph. What does that show?",
  ]);
  assert.equal(result?.title, "The symptom followed the moved component");
  assert.match(result.detail, /does not establish a specific defect/);
  assert.match(result.nextChecks[0], /independently test/);
});

test("keeps location-specific causes live when the reported symptom stayed", () => {
  const result = substitutionComparison([
    "Cylinder 2 misfired at warm idle. We swapped coils between cylinders 2 and 4.",
    "Under the same operating conditions, the misfire stayed on cylinder 2. What can we conclude?",
  ]);
  assert.equal(result?.title, "The symptom stayed at the original location");
  assert.match(result.detail, /location-specific/);
});

test("rejects mismatched or undocumented conditions, including false equivalence through one matched dimension", () => {
  const prefix = "The noise was at the front left at 55 mph and under load. We swapped tires between front left and front right. ";
  for (const retest of [
    "The noise moved to the front right at 25 mph under load.",
    "The noise moved to the front right at 25 mph under the same conditions.",
    "The noise moved to the front right.",
    "The noise moved to the front right at the same load.",
    "The noise moved to the front right in not the same conditions.",
  ]) assert.match(substitutionComparison([prefix + retest + " What does that mean?"])?.title ?? "", /conditions/);
});

test("keeps simultaneous changes and conflicting or incomplete symptom evidence inconclusive", () => {
  const prefix = "The misfire was at cylinder 1 at idle. ";
  assert.match(substitutionComparison([prefix +
    "We swapped coils and plugs between cylinders 1 and 3. At idle the misfire moved to cylinder 3. What does that show?",
  ])?.title ?? "", /does not isolate/);
  assert.match(substitutionComparison([prefix +
    "We swapped coils between cylinders 1 and 3 and replaced an injector. At idle the misfire moved to cylinder 3. What does that show?",
  ])?.title ?? "", /does not isolate/);
  for (const retest of [
    "The misfire appeared at cylinder 3 at idle.",
    "The misfire moved to cylinder 3 at idle. The misfire was present on cylinder 1 at idle.",
    "The misfire stayed on cylinder 1 at idle. The misfire was present at cylinders 1 and 3 at idle.",
    "The noise moved to cylinder 3 at idle.",
    "The misfire moved to cylinder 4 at idle.",
  ]) assert.equal(substitutionComparison([prefix +
    "We swapped coils between cylinders 1 and 3. " + retest + " What does that show?",
  ])?.title, "The substitution outcome is inconclusive");
});

test("avoids prospective instructions, unconnected questions, and changes outside equivalent locations", () => {
  for (const prompt of [
    "The misfire was on cylinder 1 at idle. If we swapped coils between cylinders 1 and 3, what would it show?",
    "The noise was at front left at 30 mph. We moved a wheel from front left to rear right. The noise moved to rear right at 30 mph. What does that show?",
    "The misfire was on cylinder 1 at idle. We swapped coils between cylinders 1 and 3. At idle it moved to cylinder 3. What torque should we use?",
  ]) assert.equal(substitutionComparison([prompt]), undefined);
});

test("binds joined reports, numbered recipients, directional shorthand and an exchanged article", () => {
  for (const turns of [
    ["A vibration came from LF at 62 mph, we swapped the wheel assemblies between LF and RF, and the vibration shifted to RF at 62 mph. What does that mean?"],
    ["Originally the rattle was at station 3 at idle, then we swapped the bushings between stations 3 and 6, after the swap the rattle moved to the new location at idle. What does this indicate?"],
    ["The whine came from the rear left at 42 mph. We swapped the hub modules side to side.", "It moved to the opposite side at 42 mph. What does this show?"],
    ["The fault was on channel 4 under load. We swapped probes between channels 4 and 7.", "Under the same operating conditions the fault followed the probe. What does this mean?"],
  ]) assert.equal(substitutionComparison(turns)?.title, "The symptom followed the moved component", turns.join(" "));
});

test("separates continued localization from an attested absence at retest", () => {
  const setup = "The rattle came from the front left at 44 mph. We swapped wheel assemblies between left and right front. ";
  assert.match(substitutionComparison([setup +
    "At 44 mph the rattle stayed at the old location. What does that tell us?",
  ])?.title ?? "", /stayed/);
  for (const outcome of [
    "At 44 mph the rattle disappeared.",
    "At 44 mph the rattle was absent on the front left. The rattle was absent on the front right.",
  ]) assert.match(substitutionComparison([setup + outcome + " What does that tell us?"])?.title ?? "", /was not reproduced/);
  assert.match(substitutionComparison([setup + "The rattle was absent at 25 mph. What does this indicate?"])?.title ?? "", /conditions/);
});

test("a separate vehicle or wrong scope is not a transferable retest", () => {
  const setup = "The noise was on the left front at 32 mph, then we moved a wheel from left front to right front. ";
  assert.match(substitutionComparison([setup +
    "On another vehicle at 32 mph the noise moved to the right front. What does this indicate?",
  ])?.title ?? "", /does not link/);
  assert.match(substitutionComparison([setup +
    "The noise moved to the rear right at 32 mph. What does this indicate?",
  ])?.title ?? "", /inconclusive/);
});

test("a possessive transfer preserves baseline qualifiers across clause boundaries", () => {
  const setup = "On a cold rig, the fault was at station 4. We moved its probe to station 8. ";
  const result = substitutionComparison([setup, "At the same load station 4 shows the fault but station 8 does not. What does that suggest?"]);
  assert.match(result?.title ?? "", /original location/);
  assert.match(result?.detail ?? "", /temperature/);
  assert.equal(substitutionComparison(["The fault was at station 4. Another station was checked. We moved its probe to station 8. The fault stayed at station 4. What does that suggest?"]), undefined);
});

test("coordinated observations distinguish intermittent signal loss and audible symptoms at each site", () => {
  const signalSetup = "Under load, channel 2 intermittently lost signal. We swapped probes between channels 2 and 6.";
  const signal = substitutionComparison([signalSetup,
    "Under the same load channel 6 reports intermittent signal loss while channel 2 signal remained present. What does this indicate?"]);
  assert.match(signal?.title ?? "", /followed the moved component/);
  const audibleSetup = "At 33 mph I heard a chirp at the front left while the front right stayed quiet. We swapped wheels between front left and front right.";
  const audible = substitutionComparison([audibleSetup,
    "At 33 mph I heard the chirp at the front left but the front right stayed quiet. What does this show?"]);
  assert.match(audible?.title ?? "", /stayed at the original location/);
  assert.notEqual(substitutionComparison([audibleSetup,
    "At 33 mph the front-left chirp was not audible while the front right chirp was not audible. What does that show?"])?.title,
  "The symptom stayed at the original location");
});

test("one recorded site produces a specific evidence gap, and a planned swap is not an intervention", () => {
  const baseline = "Under load, channel 2 intermittently lost signal.";
  const observation = "Under the same load channel 6 reports intermittent signal loss. What does this indicate?";
  const incomplete = substitutionComparison([baseline, "We swapped probes between channels 2 and 6.", observation]);
  assert.match(incomplete?.title ?? "", /inconclusive/);
  assert.match(incomplete?.nextChecks[0] ?? "", /original site/);
  assert.equal(substitutionComparison([baseline, "We intended to swap probes between channels 2 and 6.", observation]), undefined);
});

test("simultaneous readings are observations, not additional changes", () => {
  const prefix = "The chirp was at the front left at 33 mph. We swapped the wheels between front left and front right.";
  const result = substitutionComparison([prefix,
    "At 33 mph we simultaneously heard the chirp at the front right while the front left stayed quiet. What does this indicate?"]);
  assert.match(result?.title ?? "", /followed the moved component/);
  const confounded = substitutionComparison([prefix,
    "We adjusted the mounting at the same time. At 33 mph we heard the chirp at the front right while the front left stayed quiet. What does this indicate?"]);
  assert.match(confounded?.title ?? "", /does not isolate/);
});

test("explicitly matched pressure and temperature keep a hydraulic location comparison scoped", () => {
  const initial = "At the same regulated pressure and oil temperature, channel 2 recorded a bypass-flow pulse. The technician moved the sensor from channel 2 to channel 4.";
  const ending = "The original pulse showed on channel 2 and channel 4 showed no pulse at that pressure and temperature. What does that support?";
  assert.match(substitutionComparison([initial, ending])?.title ?? "", /stayed at the original location/);
  assert.match(substitutionComparison([initial, ending.replace("at that pressure and temperature", "at a higher regulated pressure")])?.title ?? "", /conditions/);
  assert.match(substitutionComparison([initial, ending.replace("The original pulse", "A control-voltage pulse")])?.title ?? "", /inconclusive/);
  assert.match(substitutionComparison([initial, ending.replace("channel 4 showed no pulse", "channel 4 showed no control-voltage pulse")])?.title ?? "", /inconclusive/);
});

test("an attested exchange with anonymous endpoints asks for both roles and missing retest conditions", () => {
  const result = substitutionComparison([
    "The motor hesitated at the baseline temperature. We exchanged drive modules between positions.",
    "The retest log recorded hesitation, with no recorded site. The ambient temperature was not recorded. What does that establish?",
  ]);
  assert.match(result?.title ?? "", /inconclusive/);
  assert.match(result?.nextChecks[0] ?? "", /source and destination/);
  assert.match(result?.nextChecks[0] ?? "", /record temperature/i);
});

test("missing position telemetry can follow a transferred module at a matched electrical operating point", () => {
  const baseline = "At 12 volts and the same load on both ports, channel 3 stopped reporting position. The shop moved the sensor from channel 3 to channel 5.";
  const retest = "At the same 12000 mV and load, channel 5 had the dropout and channel 3 did not. Does that point to the moved sensor?";
  assert.match(substitutionComparison([baseline, retest])?.title ?? "", /followed the moved component/);
  assert.match(substitutionComparison([baseline, retest.replace("12000 mV", "14000 mV")])?.title ?? "", /conditions/);
  assert.match(substitutionComparison([baseline, retest.replace("had the dropout", "lost its pressure report")])?.title ?? "", /inconclusive/);
});

test("matching anonymous position labels cannot bridge different vehicle records", () => {
  const result = substitutionComparison([
    "At steady output the fan made a buzz. The work order records a swap of the two relay positions.",
    "The follow-up sheet is from a different truck. Can the forms together identify the cause?",
  ]);
  assert.match(result?.title ?? "", /does not link/);
  assert.match(result?.nextChecks[0] ?? "", /same vehicle or test assembly/);
});

test("positive reports at both sites preclude exclusive transfer even without matching retest load", () => {
  const result = substitutionComparison([
    "The signal dropout was at channel 1 at 24 volts under load. We swapped encoders between channels 1 and 4.",
    "The log shows the dropout at channel 1 and at channel 4. Does that point to the encoder?",
  ]);
  assert.match(result?.detail ?? "", /both locations/);
  assert.match(result?.title ?? "", /inconclusive/);
});

test("typed short names and bare exchange endpoints bind only to a unique numbered role", () => {
  const baseline = "The bench report showed a frequency trace discontinuity on test port 19 at 8 V.";
  const exchange = "The technician interchanged the modules from 19 to 21.";
  const retest = "At 8 V port 19 still showed the frequency trace discontinuity and port 21 did not show it. Which location does the evidence favor?";
  assert.match(substitutionComparison([baseline, exchange, retest])?.title ?? "", /stayed at the original location/);
  assert.equal(substitutionComparison([baseline, "A sensor port 11 was logged as unrelated.", exchange, retest]), undefined);
  assert.doesNotMatch(substitutionComparison([baseline, exchange.replace("21.", "21 volts."), retest])?.title ?? "", /stayed at the original location/);
});

test("cross-record pronouns inherit only an unambiguous observation, and both sites positive stay inconclusive", () => {
  const baseline = "The torque bench showed a double edge on the right at idle.";
  const exchange = "The lab exchanged the left and right pickups.";
  const primary = "At idle the recorder showed the double edge on the left.";
  const question = "Can the records identify a location?";
  const conflict = substitutionComparison([baseline, exchange, primary, "The second recorder logged it on the right.", question]);
  assert.match(conflict?.detail ?? "", /both locations|conflict/);
  const exclusive = substitutionComparison([baseline, exchange, primary, "The second recorder did not observe it on the right.", question]);
  assert.match(exclusive?.title ?? "", /followed the moved component/);
  const ambiguous = substitutionComparison([baseline, exchange, primary, "A separate record showed a noise on the right.",
    "The second recorder logged it on the right.", question]);
  assert.match(ambiguous?.title ?? "", /inconclusive/);
  assert.doesNotMatch(ambiguous?.detail ?? "", /both locations/);
});

test("repeated bench settings preserve paired-site findings across percentage and frequency units", () => {
  const setup = "At the same duty cycle and frequency, the lab recorded interruptions on channel 12 at 0.5 kHz and 40% duty cycle. We swapped modules at channels 12 and 14.";
  const retest = "At the same duty cycle and frequency, channel 14 recorded interruptions at 500 Hz with duty cycle 40% and channel 12 stayed clear. What does that suggest?";
  assert.match(substitutionComparison([setup, retest])?.title ?? "", /followed the moved component/);
  assert.match(substitutionComparison([setup, retest.replace("500 Hz", "600 Hz")])?.detail ?? "", /changed conditions: frequency/i);
  assert.match(substitutionComparison([setup, retest.replace("duty cycle 40%", "duty cycle 45%")])?.detail ?? "", /changed conditions: duty cycle/i);
});

test("unlocated observations need both stop records even if the setting was repeated", () => {
  const result = substitutionComparison([
    "The test stand produced a sudden squeak at one stop. The shop swapped both dampers.",
    "At the original setting the replay contains the squeak, but the log does not identify which stop or what happened at the other stop. Can this identify a damper?",
  ]);
  assert.match(result?.title ?? "", /inconclusive/);
  assert.match(result?.detail ?? "", /other site/);
});

test("a reported zero at the second site cannot hide changed temperature and speed", () => {
  const result = substitutionComparison([
    "The hot drive module logged interruptions at channel 2 at 1,500 rpm. We swapped boards between channels 2 and 3.",
    "The cold repeat at 1,000 rpm recorded interruptions at channel 2 and channel 3 recorded none. Can we isolate the board?",
  ]);
  assert.match(result?.title ?? "", /conditions/);
  assert.match(result?.detail ?? "", /changed conditions: rpm, temperature/i);
});

test("ordinal endpoints and explicitly repeated electrical settings bind an interruption and full-run control", () => {
  const setup = "The fourth bench channel quit late in the run at quarter command and 9 V. The shop swapped drivers at channels 4 and 7.";
  const repeat = "At the same command and input voltage, channel 4 operated throughout the full cycle and channel 7 cut out. What does the exchange show?";
  assert.match(substitutionComparison([setup, repeat])?.title ?? "", /followed the moved component/);
  assert.match(substitutionComparison([setup, repeat.replace("same command and input voltage", "50% command and 9 V")])?.detail ?? "", /changed conditions: command/i);
  assert.doesNotMatch(substitutionComparison([setup, repeat.replace("operated throughout the full cycle", "operated briefly")])?.title ?? "",
    /followed the moved component/);
});

test("oscillation and a steady measurement distinguish variation from an instrumentation exchange", () => {
  const result = substitutionComparison([
    "The reading on socket 6 jumped up and down at idle. The shop moved the pickup from socket 6 to socket 8.",
    "At the same idle, the oscillation stayed on socket 6. Socket 8 recorded a steady reading. Does that point at the pickup?",
  ]);
  assert.match(result?.title ?? "", /stayed at the original location/);
  assert.match(result?.detail ?? "", /does not certify/);
});

test("unlabeled reciprocal exchange preserves conflicting same-run testimony without assigning sites", () => {
  const setup = "The enclosure buzzed near the right opening. We switched both removable inserts.";
  const retest = "One report for that same run says the buzz stayed right. Another says it shifted left while the right was quiet.";
  const result = substitutionComparison([setup, retest, "Can those notes locate the buzz?"]);
  assert.match(result?.detail ?? "", /different sites in the same retest/);
  const unlabeled = substitutionComparison([setup,
    "There is a buzz in the new clip, but neither opening is labeled. Can we say it followed an insert?"]);
  assert.match(unlabeled?.detail ?? "", /other site/);
});

test("a bounded whole-assembly observation cannot isolate a subcomponent after an extra adjustment", () => {
  const result = substitutionComparison([
    "The rattle was at the left side. The technicians moved the two assemblies to opposite sides and adjusted both supports.",
    "The rattle now follows the original left assembly. Can that distinguish its bushing from its mount?",
  ]);
  assert.match(result?.detail ?? "", /cannot distinguish individual parts/);
  assert.match(result?.detail ?? "", /additional adjustment/);
});

test("matched cross-channel operation needs two explicit sites and a completed reciprocal change", () => {
  const baseline = "Station 2 had the whine and station 6 sounded clean at the same frequency and level.";
  const matched = "Station 2 is clean now and station 6 showed the whine at that same frequency and level. Does it track the component?";
  assert.match(substitutionComparison([baseline, "The units traded stations.", matched])?.title ?? "", /followed/);
  assert.doesNotMatch(substitutionComparison([baseline, "The units would swap stations.", matched])?.title ?? "", /followed/);
  assert.doesNotMatch(substitutionComparison([baseline, "The units traded stations.", matched.replace("Station 2 is clean now and ", "")])?.title ?? "", /followed/);
  const anonymous = substitutionComparison([
    "The bench held two identical indicators. One was dim. The indicators were swapped.",
    "The clip shows one is still dim. What observation would establish whether that followed an indicator?",
  ]);
  assert.match(anonymous?.detail ?? "", /other site/);
});

test("an explicit reciprocal exchange on the same axle can bind a reported exclusive site", () => {
  const setup = "Extra pulses were recorded on the front right at 15 mph. The technician exchanged both pickup units on that axle.";
  const retest = "At 15 mph the trace recorded extra pulses at the front left only. What does that show?";
  assert.match(substitutionComparison([setup, retest])?.title ?? "", /followed the moved component/);
  assert.doesNotMatch(substitutionComparison([setup, retest.replace("front left only", "rear left only")])?.title ?? "", /followed/);
  const oneSite = "At 15 mph the trace recorded the pulses at the front left. The technician only checked that side. What does that show?";
  assert.match(substitutionComparison([setup, oneSite])?.title ?? "", /inconclusive/);
});

test("a passive paired swap and a continued symptom without a labeled retest site do not narrow the fault", () => {
  const result = substitutionComparison([
    "The rig recorded a dropout under load. Both removable detector modules were swapped without any other intervention.",
    "The load was repeated and the clip recorded a dropout again, but the module identity is missing. Has the exchange narrowed the cause?",
  ]);
  assert.match(result?.title ?? "", /inconclusive/);
  assert.match(result?.nextChecks[0] ?? "", /both labeled sites/);
});

test("lettered and abbreviated endpoints bind only when their roles identify the same pair", () => {
  const baseline = "At 40 Hz the recorder logged a click on ch. B. The technician moved the pickup from B to D.";
  const retest = "At 40 Hz the click was present on channel D and ch B recorded none. What does this show?";
  assert.match(substitutionComparison([baseline, retest])?.title ?? "", /followed the moved component/);
  assert.doesNotMatch(substitutionComparison([baseline, retest.replace("channel D", "socket D")])?.title ?? "", /followed/);
  assert.doesNotMatch(substitutionComparison([baseline, retest.replace("ch B recorded none", "the reading at ch B was not recorded")])?.title ?? "", /followed/);
});

test("a typed lettered pair can be exchanged without promoting lowercase prose to an endpoint", () => {
  const baseline = "At steady 60 Hz the trace recorded interruptions on station H. The shop swapped modules between stations H and K.";
  const retest = "At steady 60 Hz station K recorded interruptions and station H stayed clear. What does this show?";
  assert.match(substitutionComparison([baseline, retest])?.title ?? "", /followed/);
  assert.doesNotMatch(substitutionComparison([baseline.replace("H and K", "H and a sample"), retest])?.title ?? "", /followed/);
});

test("a return leg and relative side can identify a reciprocal test on one known axle", () => {
  const initial = "At 28 mph the front right probe logged a pulse. The mechanic moved that probe to the left and returned the left probe back.";
  const repeat = "At the same 28 mph, the right gave a pulse and the left ran normally. What does the exchange show?";
  assert.match(substitutionComparison([initial, repeat])?.title ?? "", /stayed at the original location/);
  assert.doesNotMatch(substitutionComparison([initial, repeat.replace("the left ran normally", "the left had no reading")])?.title ?? "", /stayed/);
});

test("an unlabeled completed swap cannot overcome changed operating conditions", () => {
  const result = substitutionComparison([
    "At room temperature the stand recorded the vibration. We swapped the drive pads.",
    "A repeat recorded the vibration with a cold fixture and lower supply voltage. Does this identify a cause?",
  ]);
  assert.match(result?.detail ?? "", /changed conditions: temperature, voltage/i);
  assert.doesNotMatch(result?.title ?? "", /followed|stayed/);
});

test("relative endpoint names and explicitly time-stamped report order preserve a substitution finding", () => {
  const before = "Before the exchange, a pulse was present on socket D at 12 V.";
  const exchange = "The technician moved the pickup from socket D to socket F.";
  const survived = "At the same 12 V the recipient socket recorded the pulse.";
  const absent = "The original socket recorded none.";
  const objective = "Does that evidence identify what the symptom followed?";
  const expected = substitutionComparison([before, exchange, survived, absent, objective]);
  assert.match(expected?.title ?? "", /followed the moved component/);
  for (const report of [
    [exchange, before, absent, survived, objective],
    [before, exchange, absent, survived, objective],
    [before, exchange, survived.replace("recipient socket", "socket F"), absent.replace("original socket", "socket D"), objective],
  ]) assert.deepEqual(substitutionComparison(report), expected);
  assert.doesNotMatch(substitutionComparison([exchange, before, survived, absent.replace("recorded none", "was not observed"), objective])?.title ?? "", /followed/);
  assert.doesNotMatch(substitutionComparison([exchange, before, survived, absent.replace("original socket", "original pickup"), objective])?.title ?? "", /followed/);
});

test("an unfamiliar observation phrase transfers only with same-phenomenon and two-site evidence", () => {
  const before = "At 16 V, we saw a narrow rebound notch at socket C.";
  const exchange = "The shop moved its transducer to socket H.";
  const after = "At 16 V, the same narrow rebound notch was present at the recipient socket, while the original socket showed no narrow rebound notch.";
  const ask = "Does that support attributing the observation to the transducer?";
  assert.match(substitutionComparison([before, exchange, after, ask])?.title ?? "", /followed the moved component/);
  assert.doesNotMatch(substitutionComparison([before, exchange, after.replace("the same narrow rebound notch", "a trailing rebound notch"), ask])?.title ?? "", /followed/);
  assert.doesNotMatch(substitutionComparison([before, exchange, after.replace("showed no narrow rebound notch", "had no reading for a narrow rebound notch"), ask])?.title ?? "", /followed/);
});

test("a passive reciprocal intervention remains attached to its subject before a changed-condition retest", () => {
  const before = "On the warmed fixture the detector showed an interruption. The removable cartridges were subsequently interchanged.";
  const retest = "The log records an interruption after the intervention. The repeat ran in a colder environment with less supply voltage.";
  const result = substitutionComparison([before, retest, "Does this identify a faulty cartridge?"]);
  assert.match(result?.detail ?? "", /changed conditions: temperature, voltage/i);
  assert.doesNotMatch(result?.title ?? "", /followed|stayed/);
  assert.doesNotMatch(substitutionComparison([before.replace("were subsequently interchanged", "were not interchanged"), retest,
    "Does this identify a faulty cartridge?"])?.detail ?? "", /changed conditions:/);
});

test("negated and planned passive transfers cannot link otherwise matching sites", () => {
  for (const action of ["were never swapped", "were not actually exchanged", "were scheduled to be swapped", "would be interchanged"]) {
    const result = substitutionComparison([
      `The noise was at channel 1 at 14 V. The modules ${action} between channels 1 and 2.`,
      "At 14 V the noise moved to channel 2. What does that show?",
    ]);
    assert.doesNotMatch(result?.title ?? "", /stayed|followed/);
  }
});
