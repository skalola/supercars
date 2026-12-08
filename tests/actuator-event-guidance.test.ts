import assert from "node:assert/strict";
import test from "node:test";
import { measurementEvidenceGuidance } from "../modules/mechanic-intelligence/domain/measurement-evidence-guidance";

import { measurementQuestionStem } from "../modules/mechanic-intelligence/domain/measurement-report";

const witness = "During the same sweep the shutter was commanded closed, but an independent camera confirmed the shutter stayed open.";
const ask = " What does this show about movement?";
const answer = (message: string) => measurementEvidenceGuidance([message]);
test("compares actual endpoints in either direction, distinguishing rest from motion", () => {
  assert.match(answer(witness + ask)!.detail, /requested closed.*stayed open/);
  assert.match(answer(witness.replace("stayed open", "stayed shut") + ask)!.detail, /Remaining there does not demonstrate movement/);
  assert.match(answer(witness.replace("stayed open", "reached the closed stop") + ask)!.title, /Movement was observed/);
  for (const report of [
    witness.replace("shutter stayed", "valve stayed"),
    witness.replace("same sweep", "other sweep"),
    witness.replace("confirmed", "might have confirmed"),
    witness.replace("independent camera", "tablet display"),
    witness.replace("During", "If during"),
    witness.replace("stayed open", "initially stayed open"),
    witness.replace("but an", "but on another run an"),
    witness.replace("but an", "but the shutter was requested open and an"),
    witness.replace("During the same sweep", "During the same sweep the engine ran. Separately"),
  ]) assert.equal(answer(report + ask), undefined, report);
});
test("requires the same speed target and recovery under the applied load", () => {
  const report = "Automatic mode was active. The target held at 820 rpm. When the load increased the regulator increased its output and the measured engine speed returned to 820 rpm.";
  const question = " What does this tell us about the loop?";
  assert.match(answer(report + question)!.detail, /returned to the unchanged 820 rpm/);
  for (const variant of [report.replace("820 rpm.", "900 rpm."), report.replace("820 rpm.", "820.5 rpm."),
    report.replace("returned to 820 rpm", "returned to 820 km/h"), report.replace("Automatic", "Manual"),
    report.replace("load increased", "load came off"), report.replace("load increased", "load increased but the setpoint changed"),
    report.replace("measured engine speed", "desired engine speed")]) {
    assert.equal(answer(variant + question), undefined, variant);
  }
});
test("keeps a second test distinct from a synchronized channel comparison", () => {
  const inquiry = "The scan position tracks its target. On a second run an independent camera showed the shutter stopping mid-travel. Which observation should I reconcile?";
  assert.match(answer(inquiry)!.detail, /shutter stopping mid-travel/);
  assert.doesNotMatch(answer(inquiry.replace("camera showed", "camera might have showed"))!.detail, /shutter stopping/);
  const observed = "The rear height returned to target after ballast was added in automatic mode.";
  const timing = " The request log and height recorder used separate clocks with unknown offset. Can I quote the delay in milliseconds?";
  assert.match(answer(observed + timing)!.detail, /return to target after load was added/);
  assert.doesNotMatch(answer(observed + timing.replace("unknown offset", "verified alignment"))!.detail, /no established alignment/);
});

test("uses a reported sensor comparison only for an identified physical observation", () => {
  const report = "The position sensor reports full cold. At the same instant a technician directly observed the door still at the warm stop, contradicting the sensor.";
  const question = " Which evidence should we reconcile?";
  assert.match(answer(report + question)!.detail, /physical observation and sensor disagree/);
  for (const variant of [report.replace("same instant", "previous test"), report.replace("observed the door", "observed the scanner display"),
    report.replace("directly observed", "might have directly observed")]) {
    assert.doesNotMatch(answer(variant + question)?.detail ?? "", /physical observation and sensor disagree/);
  }
  assert.doesNotMatch(answer("The controller never requested warm. Does this prove the blend door moved?")?.detail ?? "", /establishes the request/);
});

test("binds a visual no-travel report to the commanded assembly without assuming its starting position", () => {
  const report = "We commanded the wastegate to close. Watching through an inspection camera for the entire sweep, its rod didn't move. Does that prove a motor fault?";
  // Instrument wording can vary while the request and observed member retain their roles.
  const result = answer(report);
  assert.match(result!.detail, /wastegate closed.*rod stay still/);
  assert.match(result!.detail, /started at the requested stop/);
  const joined = report.replace("to close. Watching", "closed while watching");
  assert.match(answer(joined)!.detail, /rod stay still/);
  for (const invalid of [
    report.replace("its rod", "the pintle"), report.replace("entire sweep", "first sample"),
    report.replace("didn't move", "didn't move until the final second"),
    report.replace("through an inspection camera", "on the scanner"),
    report.replace("We commanded", "If we commanded"),
    report.replace("to close.", "to close on Monday.").replace("Watching", "On Tuesday, watching"),
  ]) assert.doesNotMatch(answer(invalid)?.title ?? "", /No travel was observed/);
});

test("locally interprets a steady idle target and a negative motion phrase without dropping other negations", () => {
  const idle = "A/C came on at idle. Setpoint never came off 725, throttle duty rose and actual RPM came back to 725. We were in closed loop. Is this a fault?";
  assert.match(answer(idle)!.detail, /unchanged 725 rpm target/);
  for (const invalid of [idle.replace("came on", "never came on"), idle.replace("725,", "750,"),
    idle.replace("closed loop", "closed loop fuel control"), idle.replace("actual RPM", "requested RPM"),
    idle.replace("at idle", "at idle on Tuesday").replace("throttle duty", "on Thursday throttle duty")]) {
    assert.doesNotMatch(answer(invalid)?.detail ?? "", /returned to the unchanged/);
  }
});

test("requires event labels tied to the command and the response, independent of report order", () => {
  const delay = " Can we determine the delay?";
  assert.match(answer("On test 2 I observed the valve move. On test 1 the logger captured the opening command." + delay)!.detail, /different runs/);
  const report = "Yesterday I logged the request. Today I watched the door reach the stop.";
  assert.match(answer(report + delay)!.detail, /different days/);
  for (const invalid of [report.replace("Yesterday", "Monday"), report.replace("Today", "Yesterday"),
    report.replace("logged", "never logged"), report + " The recording was continuous across midnight."]) {
    assert.doesNotMatch(answer(invalid + delay)?.detail ?? "", /different days/);
  }
});

test("makes a percentage command conditional on the scale and the identified starting stop", () => {
  const report = "We requested the wastegate to 35.5%. Its rod was already at its closed stop before we ran the sweep. The rod stayed put.";
  assert.match(answer(report + " Is the actuator faulty?")!.detail, /rod started against the closed stop.*35.5%/);
  for (const variant of [report.replace("35.5%", "135%"), report.replace("Its rod", "Its plunger"), report.replace("The rod stayed", "The flap stayed"),
    report.replace("already at", "possibly at")]) assert.doesNotMatch(answer(variant + " Is the actuator faulty?")?.title ?? "", /starting stop/);
});

test("compares persistent idle with its target without treating a brief dip as a failure", () => {
  const report = "Desired idle held at 850 rpm while the compressor came on. The tachometer remained at 650 rpm even as the idle valve duty rose.";
  assert.match(answer(report + " Did the loop compensate?")!.detail, /850 rpm.*650 rpm/);
  for (const variant of [report.replace("remained", "briefly dipped"), report.replace("650 rpm", "650 km/h"), report.replace("duty rose", "duty never rose")]) {
    assert.doesNotMatch(answer(variant + " Did the loop compensate?")?.title ?? "", /stayed below/);
  }
});

test("compares only the adjacent dated capture with a reported next-day response", () => {
  const prior = "The logger captured the command on Monday but we did not get a position trace.";
  const next = "The next day we filmed the valve reaching its stop. How long did it take from the request?";
  assert.match(measurementEvidenceGuidance([prior, next])!.detail, /different days/);
  for (const history of [[prior, "We checked an unrelated problem.", next], [prior.replace("captured", "never captured"), next], [next],
    [prior, next.replace("filmed the valve", "might have filmed the valve")]]) {
    assert.doesNotMatch(measurementEvidenceGuidance(history)?.detail ?? "", /different days/);
  }
});

test("traces a camera pointed at a scan display to the original channel", () => {
  const report = "The wastegate scan value rose. We filmed only the scanner screen.";
  assert.match(answer(report + " Can I verify rod position from that?")!.detail, /no independent measurement/);
  assert.doesNotMatch(answer(report.replace("the scanner screen", "the wastegate rod") + " Can I verify rod position from that?")?.title ?? "", /displayed signal/);
});

test("distinguishes a video of diagnostic readouts from a physical position recording", () => {
  const question = " Can it independently show how far the wastegate rod travelled?";
  for (const report of ["My phone video is of the numbers on the diagnostic tablet.",
    "The video shows readings from my scan tool.", "I recorded the values shown on the scanner."]) {
    const result = answer(report + question);
    assert.match(result!.title, /displayed signal/);
    assert.match(result!.nextChecks![0], /direct view or independent position/);
  }
  for (const report of ["I filmed the rod with the diagnostic tablet.", "The tablet video shows the linkage moving.",
    "I might have filmed the values on the scanner.", "The video shows readings from my scanner and direct footage of the rod."]) {
    assert.doesNotMatch(answer(report + question)?.title ?? "", /displayed signal/);
  }
});

test("bounds an idle dip to a trace that ends before recovery can be judged", () => {
  const question = " Can I call the idle control a failure?";
  for (const report of ["The ECU wanted 810 at idle. It fell to 650 for a split second and I stopped logging.",
    "Target idle was 810 rpm. The tach briefly dropped to 650 rpm before the recording ended."]) {
    const result = answer(report + question);
    assert.match(result!.detail, /650 rpm.*810 rpm/);
    assert.match(result!.nextChecks![0], /target and actual idle speed/);
  }
  for (const report of ["Target idle was 810 rpm. The tach stayed at 650 rpm until the recording ended.",
    "Target idle was 810 rpm. Pressure briefly dropped to 650 kPa before the recording ended.",
    "Target idle was 810 rpm. The tach briefly dropped to 650 rpm, then recovered to target before the recording ended.",
    "Target idle was 810 rpm. If the tach briefly dropped to 650 rpm before the recording ended.",
    "Target idle was 810 rpm. The tach briefly dropped to 950 rpm before the recording ended."]) {
    assert.doesNotMatch(answer(report + question)?.title ?? "", /trace ended/i);
  }
});

test("identifies the recorded graph as a scan channel independently of the camera used", () => {
  const question = " Can that confirm that the wastegate arm physically opened?";
  for (const report of ["A buddy took a movie of the live-data graph on my scan tablet.",
    "The scanner reports the shutter opened. I took a photo of the position plot on the diagnostic tablet.", "My clip shows the PID graph from the scan tool."]) {
    assert.match(answer(report + question)!.title, /displayed signal/);
  }
  for (const report of ["I took a movie of the wastegate rod using my scan tablet.",
    "I took a movie of the live-data graph and the rod moving beside it.",
    "I took a movie of the live-data graph on my scan tablet. My helper watched the arm move.",
    "I might have taken a photo of the position plot on the diagnostic tablet."]) {
    assert.doesNotMatch(answer(report + question)?.title ?? "", /displayed signal/);
  }
});

test("distinguishes a single recorded engine-speed point from an observed recovery interval", () => {
  const ask = " Is it taking too long to come back up?";
  for (const report of ["The revs blipped down when the fans came on. My log only has that first point.",
    "Engine speed dipped after the compressor came on. I captured just one sample."]) {
    const r = answer(report + ask)!;
    assert.match(r.detail, /one recorded speed point/i);
    assert.match(r.nextChecks![0], /target and actual engine speed/i);
  }
  for (const report of ["Engine speed dipped. The pressure log only has one sample.",
    "Engine speed dipped. My log has one sample per second.",
    "Engine speed dipped. I captured just one sample. It recovered five seconds later.",
    "If the revs fell when the fans came on. My log only has that first point.",
    "Fan speed dipped. I captured just one sample."]) {
    assert.doesNotMatch(answer(report + ask)?.detail ?? "", /one recorded speed point/i);
  }
});

test("separates a scanner recording from a witness account, including on an additive follow-up", () => {
  const scan = "I screen-recorded my scan app during a flap sweep.";
  const witness = "I also watched the flap reach its closed stop.";
  const question = " Does the video independently prove the flap moved?";
  for (const turns of [[scan + " " + witness + question], [witness + " " + scan + question], [scan, witness + question]]) {
    const reply = measurementEvidenceGuidance(turns);
    assert.match(reply!.detail, /scanner readout.*witness saw the flap reach its closed stop/i);
    assert.match(reply!.nextChecks![0], /commanded or measured.*same mechanism and sweep/i);
  }
  for (const turns of [[scan, "Correction: " + witness + question],
    [scan, "I also watched the flap reach its closed stop on the display." + question],
    [scan + " I might also have seen the flap move." + question],
    [scan + " " + witness + " My helper watched the rod move." + question],
    ["I watched the rod move while my helper recorded the values on the scanner." + question]]) {
    assert.doesNotMatch(measurementEvidenceGuidance(turns)?.title ?? "", /observed directly|repeats the displayed signal/);
  }
});

test("uses sampling metadata without treating the observation window as recovery time", () => {
  const dip = "Idle sagged under load. ";
  const ask = " How long was recovery?";
  const trace = answer(dip + "We logged one sample per second for twenty seconds." + ask)!;
  assert.match(trace.detail, /one sample per second for twenty seconds/);
  assert.match(trace.nextChecks![0], /timestamps with target and actual engine speed/);
  assert.match(answer(dip + "The datalog ended on the very first dot." + ask)!.detail, /one recorded speed point/i);
  for (const report of ["The fuel pressure dipped. My log has one sample per second for twenty seconds.",
    dip + "The fan log has one sample per second for twenty seconds.",
    dip + "We logged one sample per second for zero seconds.",
    dip + "We logged one sample per second for twenty seconds. It recovered in four seconds.",
    "Suppose idle sagged under load. I captured just one sample."]) {
    assert.doesNotMatch(answer(report + ask)?.title ?? "", /timestamped speeds|needs a speed trace/);
  }
  assert.doesNotMatch(answer(dip + "I captured one sample. How long should brake pads last?")?.title ?? "", /needs a speed trace/);
});

test("equates sampling frequencies and periods while identifying the actual measurement window", () => {
  const ask = " How long did recovery take?";
  for (const report of ["I recorded a ten-second log at 5 Hz after the RPM dipped.",
    "After the RPM dipped, we logged at five samples per second for 10 s.",
    "Engine speed dipped. We recorded every 200 ms for ten seconds.",
    "Engine speed dipped. We recorded for 10 seconds at 300 samples/min."]) {
    const reply = answer(report + ask)!;
    assert.match(reply.detail, /0\.2 seconds between samples/);
    assert.match(reply.nextChecks![0], /timestamps with target and actual engine speed/);
    assert.equal(reply.detail.includes("onset may be missing"), /after the RPM dipped/i.test(report));
  }
  const rateOnly = answer("RPM dipped. We sampled at 8 Hz." + ask)!;
  assert.match(rateOnly.detail, /0\.125 seconds between samples/);
  assert.doesNotMatch(rateOnly.detail, /for .*seconds/);
  const slow = answer("Idle dipped. We logged at 0.5 Hz for one minute." + ask)!;
  assert.match(slow.detail, /2 seconds between samples/);
  for (const report of ["I recorded a ten-second fan pressure log at 5 Hz after the RPM dipped.",
    "I might have recorded a ten-second log at 5 Hz after the RPM dipped.",
    "Engine speed dipped. I recorded at 0 Hz for ten seconds.",
    "Engine speed dipped. The solenoid switched at 5 Hz for ten seconds.",
    "Engine speed dipped. We logged at 5 Hz for 0 s.",
    "Engine speed dipped. I recorded at 5 Hz or 10 Hz for five seconds.",
    "Engine speed dipped. We recorded a ten-second log at 5 Hz. It recovered in two seconds."]) {
    assert.doesNotMatch(answer(report + ask)?.detail ?? "", /between samples/);
  }
});

test("keeps screen-capture aliases attached to a diagnostic source", () => {
  const ask = " Is that independent evidence of valve travel?";
  for (const medium of ["screenshot", "screen grab", "screen-grab", "screen capture"]) {
    const result = answer(`In person, I watched the valve close. We saved a ${medium} of our scan data.` + ask)!;
    assert.match(result.detail, /scanner readout.*witness saw the valve close/);
  }
  for (const report of ["I saved a screen grab of the inspection camera.",
    "I saved a screen grab of the scanner and the rod beside it.",
    "I might have saved a screen grab of the scan data."]) {
    assert.doesNotMatch(answer(report + ask)?.title ?? "", /repeats the displayed signal/);
  }
});

test("binds a saved plot only to the adjacent reported scanner channel", () => {
  const display = "The shutter moved on the scanner.";
  const followUp = "I saved a screenshot of its PID plot. Does it independently confirm shutter movement?";
  for (const turns of [[display + " " + followUp], [display, followUp]]) {
    const reply = measurementEvidenceGuidance(turns)!;
    assert.match(reply.detail, /preserves the diagnostic readout/);
    assert.match(reply.nextChecks![0], /direct view or independent position measurement/);
  }
  assert.match(answer(followUp)!.title, /Identify the source/);
  for (const turns of [[display, "Correction: " + followUp], ["If the shutter moved on the scanner.", followUp],
    [display + " We switched to another tool. " + followUp]]) {
    assert.doesNotMatch(measurementEvidenceGuidance(turns)?.title ?? "", /repeats the displayed signal/);
  }
});

test("attributes camera pixels to the inspected mechanism and limits one frame to an instant", () => {
  const ask = " Does that independently confirm the position?";
  for (const report of ["I saved a screengrab of a borescope feed showing the flap open.",
    "The frame from our inspection camera shows the rod closed.", "We took a photo of the endoscope view showing the valve shut."]) {
    const reply = answer(report + ask)!;
    assert.match(reply.detail, /position at that instant/);
    assert.match(reply.nextChecks![0], /mechanism in view.*frame time/);
  }
  for (const report of ["I might have saved a screengrab of a borescope feed showing the flap open.",
    "I saved a screenshot of the borescope overlay saying the flap was open.",
    "A frame from the inspection camera shows the scanner display.",
    "I saved a screenshot of the borescope showing the flap open or closed."]) {
    assert.doesNotMatch(answer(report + ask)?.detail ?? "", /position at that instant/);
  }
});

test("converts configured logger cadence without claiming an observed trace", () => {
  const ask = " Is that how fast the idle recovered?";
  for (const report of ["Engine speed dipped and my logger was set to 20 Hz.",
    "Revs fell. We configured the data logger for every 50 ms.", "Idle sagged. Our sample rate was set at 1200 samples/min."]) {
    const reply = answer(report + ask)!;
    assert.match(reply.detail, /setting.*0\.05 seconds per sample/i);
    assert.match(reply.nextChecks![0], /saved timestamps.*target and actual/);
    assert.doesNotMatch(reply.detail, /logger sampled|recorded for/i);
  }
  for (const report of ["Engine speed dipped and my logger might have been set to 20 Hz.",
    "Fan speed dipped and my logger was set to 20 Hz.", "RPM dipped. The solenoid was set to 20 Hz.",
    "RPM dipped and my logger was set to 0 Hz.", "RPM dipped. The logger was set to 20 Hz or 40 Hz."]) {
    assert.doesNotMatch(answer(report + ask)?.detail ?? "", /nominal interval/i);
  }
});

test("uses saved RPM spacing alongside a requested logger rate without inferring recovery or dropped samples", () => {
  const setting = "The scan logger was configured for 10 Hz";
  const rows = "the saved RPM rows are 400 ms apart";
  const ask = " How fast did the engine recover?";
  for (const report of [setting + ", but " + rows, rows + " while " + setting, setting + ". " + rows,
    setting + ". The RPM timestamps are at 0 seconds and 400 milliseconds"]) {
    const reply = answer("Idle dipped. " + report + "." + ask)!;
    assert.match(reply.detail, /every 0\.1 seconds.*gap.*0\.4 seconds.*farther apart/);
    assert.match(reply.nextChecks![0], /target RPM and actual RPM/);
    assert.doesNotMatch(reply.detail, /dropped|missed samples/);
  }
  for (const report of [setting + ", but the saved pressure rows are 0.4 seconds apart",
    setting + ". If the saved RPM rows are 0.4 seconds apart", setting + ". " + rows + " on a different run",
    setting + ". The RPM timestamps are at 3 seconds and 1 second", setting + ". " + rows + ". The RPM rows are 0.9 seconds apart",
    setting + ". The fan logger was set to 4 Hz. " + rows]) {
    assert.doesNotMatch(answer("Idle dipped. " + report + "." + ask)?.detail ?? "", /gap between the saved RPM rows/);
  }
});

test("bounds a return only when the timestamped RPM readings identify the held target", () => {
  const ask = " How long did idle recovery take?";
  const rows = "The saved RPM rows were 680 rpm at 2.0 s and 800 rpm at 2.4 s.";
  const target = "The idle target stayed at 800 rpm. ";
  const reply = answer(target + rows + ask)!;
  assert.match(reply.detail, /680 to 800 rpm.*at most 0\.4 seconds/);
  assert.match(reply.nextChecks![0], /onset timestamp.*stayed at target/);
  const timeFirst = "The engine speed rows were at 2000 ms: 680 rpm and 2.4 s: 800 rpm.";
  assert.equal(answer(target + timeFirst + ask)!.detail, reply.detail);
  assert.match(answer(rows + ask)!.nextChecks![0], /What was the target RPM/);
  for (const report of [target + rows.replace("800 rpm at", "790 rpm at"),
    target + rows.replace("680 rpm at", "800 rpm at"), target + rows.replace("2.4 s", "2.0 s"),
    target + rows + " The target changed.", target + rows.replace("680 rpm", "680 psi")]) {
    assert.doesNotMatch(answer(report + ask)?.detail ?? "", /at most/);
  }
});

test("carries a configuration into an explicitly linked RPM log follow-up", () => {
  const preceding = "Idle dipped. I set the logger to 5 Hz. How fast did idle recover?";
  const rows = "The saved RPM rows are 400 ms apart. How long did idle recovery take?";
  const linked = measurementEvidenceGuidance([preceding, "From the same log, " + rows])!;
  assert.match(linked.detail, /every 0\.2 seconds.*gap.*0\.4 seconds/);
  assert.doesNotMatch(measurementEvidenceGuidance([preceding, rows])?.detail ?? "", /logger setting/);
});

test("computes every RPM sample interval and preserves the clock units", () => {
  const ask = " Are those evenly spaced, and can I time the recovery?";
  for (const report of ["My scan tool was set for 5 Hz. The RPM log goes 4.00 s, 4.20 s, 4.65 s.",
    "The logger was set to 5 Hz. The RPM timestamps (ms): 4000, 4200, 4650.",
    "I set the logger to 5 Hz. The RPM samples were at 4 s, 4200 ms and 4.65 s."]) {
    const reply = answer(report + ask)!;
    assert.match(reply.detail, /every 0\.2 seconds.*consecutive gaps are 0\.2 seconds, 0\.45 seconds.*unevenly spaced/);
    assert.match(reply.nextChecks![0], /actual RPM/);
  }
  assert.match(answer("The RPM timestamps in seconds: 4, 4.2, 4.4." + ask)!.detail, /timestamps are evenly spaced/);
  const spacingOnly = answer("The RPM timestamps (ms): 0, 100, 350. Are they evenly spaced?")!;
  assert.equal(spacingOnly.nextChecks, undefined);
  assert.match(spacingOnly.detail, /unevenly spaced/);
  const epoch = answer("The RPM log shows 1800000000.1 s, 1800000000.2 s, 1800000000.3 s." + ask)!;
  assert.match(epoch.detail, /0\.1 seconds, 0\.1 seconds.*timestamps are evenly spaced/);
  for (const rows of ["4 s, 4.2 s, 4.1 s", "4 s, 4.2 s, 4.2 s", "4 s, 4.2, 4.4 s",
    "4 s, invalid, 4.4 s", "4 s, 4.2 s from another run, 4.65 s", "4 s, 4.2 s,"]) {
    assert.doesNotMatch(answer("The RPM log shows " + rows + "." + ask)?.detail ?? "", /consecutive gaps/);
  }
});

test("explains a reported hole without assigning it a symptom duration or lost-record count", () => {
  for (const report of ["I requested ten samples a second in the logger, but there is a half-second hole in my RPM trace.",
    "I set my scan tool to 10 Hz. My RPM log shows a 500 ms dropout."]) {
    const reply = answer(report + " Is that a half-second stumble?")!;
    assert.match(reply.detail, /every 0\.1 seconds.*trace is 0\.5 seconds.*unknown/);
    assert.match(reply.nextChecks![0], /actual RPM and target RPM on both sides/);
  }
  for (const report of ["There might be a half-second gap in my RPM log.",
    "There was a half-second gap in my pressure trace.", "There was a half-second stumble in my RPM trace."]) {
    assert.doesNotMatch(answer(report + " Was that an engine stumble?")?.detail ?? "", /reported gap in the RPM trace/);
  }
});

test("keeps an explicitly blank RPM unknown and bounds a return between measured rows", () => {
  const target = "The idle target stayed at 800 rpm. ";
  const rows = "The RPM rows were at 0 s: 800 rpm, 1 s: 610 rpm, 1.2 s: missing, and 1.5 s: 800 rpm.";
  const result = answer(target + rows + " How long did idle recovery take?")!;
  assert.match(result.detail, /800, 610, missing, 800/);
  assert.match(result.detail, /last observed low reading.*at most 0\.5 seconds/);
  assert.doesNotMatch(answer(target + rows.replace("1.5 s: 800 rpm", "1.5 s: blank") + " How long did recovery take?")!.detail, /at most/);
});

test("interprets slash-delimited clocks consistently across RPM and throttle feedback", () => {
  for (const channel of ["RPM", "throttle-position sensor"]) {
    for (const trace of [channel + " sample times: 2s/2100ms/2.4s", channel + " timestamps (ms): 2000 / 2100 / 2400"]) {
      assert.match(answer(trace + ". Are they evenly spaced?")!.detail, /0\.1 seconds, 0\.3 seconds.*unevenly spaced/);
    }
  }
  const percent = "TPS rows were 0% at 0s / N/A at 60ms / 15% at 200ms.";
  const reply = answer(percent + " Did the throttle stick?")!;
  assert.match(reply.detail, /0\.06 seconds, 0\.14 seconds.*0%, missing, 15%/);
  assert.match(reply.nextChecks![0], /commanded throttle position with measured feedback/);
});

test("recognizes explicit gap endpoints, including a shared end unit", () => {
  for (const span of ["between 6 and 7 seconds", "from 6000ms to 7s", "between six seconds and seven seconds"]) {
    const reply = answer("My RPM export has an empty stretch " + span + ". Does that mean the car stalled?")!;
    assert.match(reply.detail, /gap in the RPM trace is 1 second.*unknown/);
  }
  const tps = answer("My TPS log has no samples from 0.5s to 950ms. Did the throttle stick?")!;
  assert.match(tps.detail, /0\.45 seconds.*unknown/);
  assert.match(tps.nextChecks![0], /same clock/);
});

test("keeps clock formats, units and command channels distinct", () => {
  for (const trace of ["Commanded throttle position rows were at 1 s and 2 s", "TPS rows were at 1s: 800 rpm / 2s: 850 rpm",
    "RPM timestamps (s): 11/12/2026", "My TPS trace has a gap from 1s to 1s",
    "If my TPS log has a gap between 1s and 3s", "RPM rows were at 0s // 2s", "RPM samples were at 0s / 2s on a different run"]) {
    assert.doesNotMatch(answer(trace + ". Are they evenly spaced?")?.detail ?? "", /gaps are|gap (?:in|between)/);
  }
  const mixed = answer("TPS sample times: 0s / 1s. RPM sample times: 1s / 4s. Are the samples evenly spaced?")!;
  assert.match(mixed.detail, /within each trace separately/);
  assert.doesNotMatch(mixed.detail, /consecutive gaps/);
});

test("assigns a feedback gap to its channel in either clause order", () => {
  const command = "Commanded throttle goes from 5% to 25% at 0.6s";
  const feedback = "the TPS export is blank from 600 ms until 850 ms";
  for (const report of [command + ". " + feedback, feedback + ". " + command, command + ", but " + feedback,
    feedback.replace("from 600 ms until", "between 600 ms and") + " and " + command]) {
    const reply = answer(report + ". Did the throttle lag the command?")!;
    assert.match(reply.detail, /requested throttle position changed from 5% to 25% at 0\.6s on the command clock/);
    assert.match(reply.detail, /gap in measured throttle position lasted 0\.25 seconds.*cannot establish a response delay/);
    assert.match(reply.nextChecks![0], /common clock.*same sweep/);
  }
});

test("keeps command samples, feedback readings and missing spans distinct", () => {
  const report = "The commanded throttle trace has a gap from 10s to 11s. TPS samples were at 1s: 0% / 1.2s: 18%.";
  const reply = answer(report + " Is that a one-second delay?")!;
  assert.match(reply.detail, /gap in commanded throttle position lasted 1 second.*measured throttle position readings are 0\.2 seconds.*0%, 18%/);
  for (const other of [report.replace("commanded throttle", "pedal position"), report.replace("TPS samples", "RPM samples"),
    report.replace("has a gap", "might have a gap"), report + " The TPS trace has a 100 ms gap."]) {
    assert.doesNotMatch(answer(other + " Did it lag?")?.title ?? "", /Compare throttle command with measured position/);
  }
});

test("links a prior command only when the feedback identifies the same log", () => {
  const prior = "Requested throttle went from 10% to 40%. Did it move?";
  const followUp = "The TPS trace was empty between 2s and 2.3s. Was the response delayed?";
  const linked = measurementEvidenceGuidance([prior, "From the same log, " + followUp])!;
  assert.match(linked.detail, /10% to 40%.*0\.3 seconds/);
  for (const message of [followUp, "Correction. " + followUp]) {
    assert.doesNotMatch(measurementEvidenceGuidance([prior, message])?.detail ?? "", /10% to 40%/);
  }
});

test("requires a verified common time reference when the reported clocks were never synchronized", () => {
  const report = "The commanded throttle changed on logger A. The actual position changed on logger B. ";
  assert.match(answer(report + "The clocks were never synchronized. Is the delay 200ms?")!.detail, /unknown clock offset.*response delay is unknown/);
  for (const condition of ["If the clocks were not synchronized", "Both clocks were synchronized", "I do not know if the clocks were aligned"]) {
    assert.doesNotMatch(answer(report + condition + ". Is the delay 200ms?")?.detail ?? "", /unknown clock offset is part/);
  }
});

test("retains named recording channels while excluding subsequent multiple-choice suggestions", () => {
  const stem = "Command on logger A. Feedback on logger B. Which record shows motion?";
  assert.equal(measurementQuestionStem(stem + " A. Command B. Feedback"), stem);
  assert.equal(measurementQuestionStem("Choose one A. trace B. snapshot"), "Choose one");
  assert.equal(measurementQuestionStem("Choose one A) trace B) snapshot"), "Choose one");
});
