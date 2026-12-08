import assert from "node:assert/strict";
import test from "node:test";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { commonSegment, currentThroughSegment } from "../modules/mechanic-intelligence/domain/junction-current";
import { comparativeWorkshopInquiry } from "../modules/mechanic-intelligence/domain/comparative-workshop-inquiry";

function both(stem: string, update?: string) {
  const inquiry = stem + " What can we conclude?";
  const partner = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp: update });
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: inquiry, observations: update ? [update] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  assert.equal(partner.providerRequests, 0);
  return [owner.title + " " + owner.detail + " " + (owner.question ?? ""), [partner.result.answer, partner.result.explanation].join(" ")];
}

const swap = "The truck drifted right on a flat road. We crossed the front tires.";
test("a side-to-side comparison distinguishes reversal from persistent pull and requires matched conditions", () => {
  for (const reply of both(swap + " Now it drifts left on the same road.")) assert.match(reply, /both moved/i);
  for (const reply of both(swap + " Now it drifts right on the same road.")) assert.match(reply, /same side/i);
  for (const reply of both(swap + " Now it drifts left.")) assert.match(reply, /same level stretch/i);
  for (const reply of both(swap + " Now it drifts left.", "Both runs were on the same flat road.")) assert.match(reply, /both moved/i);
});

const cooling = "We aimed a shop fan at the condenser. Head pressure dropped.";
test("forced airflow requires observed responses from both instruments on the same intervention", () => {
  for (const reply of both(cooling)) assert.match(reply, /how did vent temperature/i);
  for (const reply of both(cooling, "Vent temperature fell.")) assert.match(reply, /actual fan operation/i);
  for (const reply of both(cooling + " The vent stayed unchanged.")) assert.match(reply, /did not show a paired improvement/i);
});

const trim = "On a warm MAF-equipped petrol engine in closed loop, combined fuel trim on bank 2 was ";
test("fuel correction follows operating points and retains display precision", () => {
  for (const reply of both(trim + "+4% at steady 2200 rpm and +19% at idle.")) assert.match(reply, /15 percentage points/i);
  for (const ending of ["+10% at idle and +18% at steady 2100 rpm.", "+10% at idle and +9% at steady 2100 rpm."])
    for (const reply of both(trim + ending)) assert.match(reply, /does not establish an idle air leak/i);
  for (const reply of both(trim + "+18% at idle.", "+4% at steady 2200 rpm.")) assert.match(reply, /14 percentage points/i);
  for (const reply of both(trim + "+18% at idle. Combined fuel trim on bank 1 was +4% at steady 2200 rpm.")) assert.match(reply, /on the same bank/i);
});

test("a question, extra intervention, prior job or substituted metric cannot supply a controlled observation", () => {
  for (const [report, question, updates] of [
    [swap, "what if it pulls left on the same road?", []],
    [swap + " We also changed the alignment. It drifts left on the same road.", "what does this show?", []],
    [cooling + " Vent temperature fell.", "which fan bolt torque should i use?", []],
    [cooling, "what can we conclude?", ["On another vehicle the vent got colder."]],
    [trim + "+18% at idle and STFT +3% at steady 2400 rpm.", "what should we check?", []],
    [trim.replace("closed loop", "open loop") + "+18% at idle and +3% at steady 2400 rpm.", "what can we conclude?", []],
  ] as const) assert.ok(!comparativeWorkshopInquiry(report.toLowerCase(), question, updates)?.detail.includes("That implicates")
    && !/Check condenser airflow at low vehicle speed|Investigate unmetered intake air at idle/.test(comparativeWorkshopInquiry(report.toLowerCase(), question, updates)?.title ?? ""));
});

test("readings retain their bank, even when the raised-speed sample comes first", () => {
  const setup = "A warm MAF-equipped gas engine in closed loop. ";
  const crossed = setup + "At steady 2100 rpm I recorded +7% total trim from bank two. I measured +23% total trim at idle on bank one.";
  for (const reply of both(crossed)) {
    assert.match(reply, /idle reading \(23%\) was from bank 1/i);
    assert.match(reply, /2100 RPM reading \(7%\) was from bank 2/i);
    assert.match(reply, /steady raised RPM on the same bank as idle/i);
  }
  for (const reply of both(crossed, "+4% at steady 2100 rpm on bank one.")) assert.match(reply, /19 percentage points/i);
  for (const reply of both(setup + "I recorded +23% total trim at idle. I recorded +7% total trim at steady 2100 rpm on bank 2.")) {
    assert.match(reply, /which bank|same bank/i);
    assert.doesNotMatch(reply, /unmetered intake air/i);
  }
});

test("road grade belongs to each run and a complete new test supersedes a confounded comparison", () => {
  const report = "The truck pulled left on a left-sloping road. We crossed the front tires. Now it pulls right on a right-sloping road.";
  for (const reply of both(report)) {
    assert.match(reply, /road slope and tire position both changed/i);
    assert.match(reply, /same level stretch/i);
  }
  for (const reply of both(report, "Retest: The car pulled right on a level road. We crossed the front tires. It pulled left on the same road.")) {
    assert.match(reply, /both moved/i);
    assert.match(reply, /right before the exchange and left afterward/i);
  }
});

test("a partial airflow test repeats the known trend and asks for the missing measurement only", () => {
  const run = "At idle, I directed a fan across the condenser. ";
  for (const reply of both(run + "The vent air got cooler.")) {
    assert.match(reply, /vent temperature fell/i);
    assert.match(reply, /what happened to high-side pressure/i);
  }
  for (const reply of both(run + "Discharge pressure rose.")) {
    assert.match(reply, /high-side pressure rose/i);
    assert.match(reply, /how did vent temperature/i);
  }
  for (const reply of both(run + "The vent stayed unchanged. High-side pressure fell.")) {
    assert.match(reply, /vent temperature stayed unchanged/i);
    assert.doesNotMatch(reply, /actual fan operation/i);
  }
});

test("short confirmations complete only the question the assistant actually asked", () => {
  const qualified = "A warm MAF-equipped gas engine in closed loop. Total trim was +20% at idle and +3% at steady 2200 rpm.";
  for (const reply of both(qualified, "Yes.")) assert.match(reply, /17 percentage points/i);
  for (const reply of both(swap + " Now it drifts left.", "Yes.")) assert.match(reply, /both moved/i);
  for (const reply of both(cooling, "Yes.")) assert.doesNotMatch(reply, /actual fan operation/i);
});

test("a later steady reading completes the comparison and changed HVAC settings block attribution", () => {
  const speed = trim + "+20% at idle and +8% at 2000 rpm.";
  for (const reply of both(speed, "+3% at steady 2000 rpm.")) assert.match(reply, /17 percentage points/i);
  for (const reply of both(cooling + " We also changed the blower setting. Vent temperature fell.")) {
    assert.match(reply, /blower setting also changed/i);
    assert.doesNotMatch(reply, /actual fan operation/i);
  }
});

test("wheel labels preserve the direction and completeness of an exchange", () => {
  const start = "Initially the car tugged left on a level lane. ";
  const end = " Now it tugs right on the same lane.";
  for (const moved of ["Moved FR to FL. Moved FL to FR.", "LF↔RF.", "We exchanged FR with LF."]) {
    for (const reply of both(start + moved + end)) assert.match(reply, /both moved/i);
  }
  for (const uncertain of ["LF -> RF.", "Worksheet: FL/FR."]) {
    for (const reply of both(start + uncertain + end)) assert.match(reply, /were the left-front and right-front wheel assemblies exchanged/i);
    for (const reply of both(start + uncertain + end, "Yes.")) assert.match(reply, /both moved/i);
  }
  for (const invalid of ["Moved RF to RR.", "Moved FR to RF.", "Moved LF to RF and LF to RF.", "If we swapped FL and FR."]) {
    for (const reply of both(start + invalid + end)) assert.doesNotMatch(reply, /both moved/i);
  }
});

test("compact scan rows bind labels to values without borrowing a unit, metric or sensor identity", () => {
  const setup = "A warm MAF-equipped gas engine in closed loop. ";
  for (const reply of both(setup + "Scan data: B2 steady 2700 RPM +2.5%, B2 idle +19.5% total trim.")) assert.match(reply, /17 percentage points/i);
  for (const reply of both("Scan log: B2 idle +21% total trim, B1 at 2100 +1%.")) {
    assert.match(reply, /bank 2/i);
    assert.match(reply, /unit unspecified/i);
  }
  for (const reply of both(setup + "Scan log: B1 idle +18% total trim, B1 at 2500 +4%.")) assert.match(reply, /without a speed unit/i);
  for (const field of ["B2S1 at steady 2400 rpm +4%", "B1 at steady 2400 rpm +4% LTFT"]) {
    for (const reply of both(setup + "Scan log: B1 idle +18% total trim and " + field + ".")) assert.doesNotMatch(reply, /unmetered intake air at idle/i);
  }
});

test("an unmeasured channel stays distinct from an unchanged or conflicting measurement", () => {
  const fan = "We ran a fan across the condenser. ";
  for (const absent of ["We couldn't measure vent temperature.", "No outlet temp reading.", "No thermometer at the outlet."]) {
    for (const reply of both(fan + "Head pressure dropped. " + absent)) {
      assert.match(reply, /high-side pressure fell/i);
      assert.match(reply, /vent temperature was not measured/i);
      assert.match(reply, /record how vent temperature changes/i);
    }
  }
  for (const reply of both(fan + "Outlet temperature dropped. We didn't check high-side pressure.")) {
    assert.match(reply, /vent temperature fell/i);
    assert.match(reply, /record how high-side pressure changes/i);
  }
  for (const reply of both(fan + "Head pressure fell. The vent air got colder. Nobody recorded vent temperature.")) assert.match(reply, /actually measured/i);
});

test("job card phase labels bind pull directions regardless of note order", () => {
  const job = "Work order: after L / before R. Wheel exchange: FR -> FL, FL -> FR. Both passes on the same level lane.";
  for (const reply of both(job.replace("Work order:", "Work order: pull"))) assert.match(reply, /right before the exchange and left afterward/i);
  const plan = "Pull R before and L after. Both passes on the same level lane. Proposed wheel change: FR -> FL, FL -> FR.";
  for (const reply of both(plan)) assert.doesNotMatch(reply, /that implicates|both moved/i);
});

test("mixed fuel-trim channel names retain their bank identities without assigning unlabeled percentages", () => {
  for (const fields of ["LTFT B2 and STFT B1", "STFT bank 1 and long-term fuel trim bank two"]) {
    for (const reply of both("The scanner lists " + fields + ". One was +17%, the other was +6%.")) {
      assert.match(reply, /different trim metrics and different cylinder banks/i);
      assert.match(reply, /same bank at warm closed-loop idle/i);
      assert.doesNotMatch(reply, /fluid leak|11 percentage points/i);
    }
  }
  const partial = "I recorded STFT B1 and LTFT B1.";
  for (const reply of both(partial)) assert.doesNotMatch(reply, /different cylinder banks/i);
  for (const reply of both(partial, "On a warm MAF-equipped gas engine in closed loop, total trim on bank 1 was +24% at idle and +4% at steady 2200 rpm.")) {
    assert.match(reply, /20 percentage points/i);
  }
});

test("a touch impression or a separate proposed cause cannot supply a missing instrument reading", () => {
  const run = "We directed a fan at the condenser. Discharge pressure dropped.";
  for (const tail of [" The vent air felt cooler to the touch.", " I checked the vents by hand, no thermometer.", " The shop suspects a faulty fan."]) {
    for (const reply of both(run + tail)) {
      assert.match(reply, /high-side pressure fell/i);
      assert.match(reply, /vent temperature/i);
      assert.doesNotMatch(reply, /added airflow lowered both/i);
    }
  }
  for (const reply of both(run + " The shop assumed the vent temperature fell.")) {
    assert.doesNotMatch(reply, /added airflow lowered both/i);
  }
});

test("owner fallback asks about the reported kind of leak", () => {
  const [intake] = both("Possibly a small intake leak somewhere.");
  assert.match(intake, /pointed you toward an air leak/i);
  assert.doesNotMatch(intake, /notice the fluid/i);
  const [puddle] = both("There's a puddle beneath my parked car.");
  assert.match(puddle, /notice the fluid/i);
});

test("reported direction changes require a completed intervention between the observed runs", () => {
  const plan = "Pull R before and L after. Both runs used the same level road. We plan to swap RF and LF.";
  for (const reply of both(plan)) {
    assert.match(reply, /listed as a plan/i);
    assert.match(reply, /actually move between/i);
  }
  for (const reply of both(plan, "Between the runs, we swapped LF and RF.")) assert.match(reply, /right before the exchange and left afterward/i);
  for (const reply of both(plan, "After both passes, we swapped LF and RF.")) assert.match(reply, /cannot identify a tire/i);
  for (const reply of both(plan, "We swapped LF and RF.")) assert.match(reply, /timing relative to the runs is unclear/i);
});

test("a vent probe can corroborate or contradict touch and must belong to the tested outlet", () => {
  const fan = "We directed a fan at the condenser. Head pressure dropped. The outlet felt cold, but ";
  for (const reply of both(fan + "the thermometer stayed at 51 F on both runs.")) {
    assert.match(reply, /51 °F both before and after/i);
    assert.match(reply, /did not show a paired improvement/i);
  }
  for (const reply of both(fan + "the vent probe went from 16 C to 12 C.")) assert.match(reply, /16 °C before and 12 °C after/i);
  for (const reply of both(fan + "the ambient thermometer went from 16 C to 12 C.")) assert.doesNotMatch(reply, /added airflow lowered both/i);
});

test("cropped scan metadata prompts for the missing labels and never assigns the old numbers to new samples", () => {
  const note = "Bank 2 and bank 1 are visible on a fuel-trim screenshot. The values are +6% and +18%. Trim type and RPM are unreadable.";
  for (const reply of both(note)) {
    assert.match(reply, /\+6% and \+18%/);
    assert.match(reply, /trim type and engine speed/i);
    assert.doesNotMatch(reply, /12 percentage points/i);
  }
  for (const reply of both(note, "Both readings were LTFT.")) {
    assert.match(reply, /what were the engine speeds/i);
    assert.doesNotMatch(reply, /trim type.*must be identified/i);
  }
  for (const reply of both(note, "On a warm MAF-equipped gas engine in closed loop, total fuel trim on bank 1 was +24% at idle and +4% at steady 2400 rpm.")) assert.match(reply, /20 percentage points/i);
});

test("an instrument on a different target cannot supply vent temperature", () => {
  const run = "We ran a fan across the condenser. Head pressure decreased. The vent air felt cooler. ";
  for (const reply of both(run + "The probe was mounted on the radiator.")) {
    assert.match(reply, /probe was at the radiator/i);
    assert.match(reply, /pressure fell/i);
    assert.match(reply, /record how vent temperature changes/i);
  }
  for (const reply of both(run + "The probe was mounted on the radiator. The thermometer stayed at 60 F on both runs.")) {
    assert.doesNotMatch(reply, /vent thermometer read 60/i);
  }
});

test("a service recommendation can separate two pull observations without documenting any work", () => {
  const prior = "The truck pulled right on a level road. ";
  const later = " Now it pulls left on the same road.";
  for (const action of ["The work order advises switching the two front wheels at our next visit.",
    "The service writer suggested swapping RF and LF.", "Front wheel exchange was recommended at the next appointment."]) {
    const report = prior + action + later;
    for (const reply of both(report)) {
      assert.match(reply, /right and then left/i);
      assert.match(reply, /recommends exchanging/i);
      assert.match(reply, /actually move between/i);
    }
    for (const reply of both(report, "We exchanged RF and LF between the road tests.")) assert.match(reply, /right before the exchange and left afterward/i);
    for (const reply of both(report, "We exchanged RF and LF before the first run.")) assert.match(reply, /before both runs/i);
  }
});

test("deferred work does not establish no movement, and performed work needs the right time window", () => {
  const report = "Pull L before and R after. Both runs used the same level road. Customer declined the front tire swap.";
  for (const reply of both(report)) {
    assert.match(reply, /exchange was declined/i);
    assert.doesNotMatch(reply, /no wheels moved/i);
  }
  for (const reply of both(report, "No wheels moved between the two passes.")) assert.match(reply, /no wheels moved/i);
  for (const reply of both(report, "Performed: we swapped RF and LF.")) assert.match(reply, /timing relative to the runs is unclear/i);
  for (const reply of both(report, "Completed work: we swapped RF and LF after the second pass.")) assert.match(reply, /after both runs/i);
  for (const reply of both("The car drifted right on a flat road. It drifted left later. We swapped LF and RF.")) {
    assert.match(reply, /did that exchange happen between/i);
  }
});

test("recommended repairs and test results serve different roles across systems", () => {
  const airflow = "We aimed a fan at the condenser. Head pressure dropped. The advisor recommends replacing the condenser next week.";
  for (const reply of both(airflow)) {
    assert.match(reply, /high-side pressure fell/i);
    assert.match(reply, /vent temperature/i);
    assert.doesNotMatch(reply, /replace the condenser/i);
  }
  for (const reply of both("The shop recommends aiming a fan at the condenser. Head pressure fell. The vent temperature dropped.")) {
    assert.doesNotMatch(reply, /added airflow lowered both/i);
  }
});

test("a billed rotation requires positions, and unnamed L/R fields require their measured quantity", () => {
  const invoice = "The car drifted right going in and left coming out. The receipt lists a wheel rotation only.";
  for (const reply of both(invoice)) assert.match(reply, /starting and ending positions/i);
  const card = "Before L / after R. Both runs used the same flat road. Performed: we swapped LF with RF between the runs.";
  for (const reply of both(card)) {
    assert.match(reply, /do the letters describe the direction/i);
    assert.doesNotMatch(reply, /that implicates/i);
  }
  for (const reply of both(card, "Yes.")) assert.match(reply, /left before the exchange and right afterward/i);
});

test("the intervention window follows both observation bounds regardless of word order", () => {
  const report = "Pull before L and after R. Both checks were on the same flat road. ";
  for (const line of [
    "The job card states that the two front wheels traded places once the second road test was finished.",
    "Both checks had ended before the front tires switched sides.",
    "Once the final check was over, we crossed LF and RF.",
  ]) {
    for (const reply of both(report + line)) assert.match(reply, /after both runs/i);
  }
  for (const reply of both(report + "We crossed LF and RF after the initial check but before the final check.")) assert.match(reply, /left before the exchange and right afterward/i);
  for (const reply of both(report + "Before the second check, we exchanged RF and LF.")) assert.match(reply, /timing relative to the first run/i);
  for (const reply of both(report + "The front wheels traded places after the second check and before the first.")) assert.match(reply, /conflicting timing/i);
});

test("timing a fan against the readings determines whether their change is interpretable", () => {
  const readings = "Head pressure fell. Vent temperature dropped. ";
  for (const reply of both(readings + "We aimed a fan at the condenser after the first reading but before the second.")) assert.match(reply, /actual fan operation/i);
  for (const reply of both(readings + "The last reading was complete before we ran a shop fan across the condenser.")) assert.match(reply, /fan was applied after both readings/i);
  const partial = readings + "We pointed a fan at the condenser after the first measurement.";
  for (const reply of both(partial)) assert.match(reply, /was the fan applied between the two readings/i);
  for (const reply of both(partial, "Yes.")) assert.match(reply, /actual fan operation/i);
});

test("unperformed work, a dated invoice and a run still in progress cannot establish the time of an exchange", () => {
  const start = "Pull before R and after L. Both checks were on the same flat road. ";
  for (const tail of ["The invoice recommends that the wheels trade places after the final check.",
    "After both readings, the invoice was printed for the front wheel exchange.",
    "We swapped the front wheels side to side after the second check started.",
    "We swapped the front wheels side to side before the first check was finished."]) {
    for (const reply of both(start + tail)) assert.doesNotMatch(reply, /shop exchanged the wheels (after|before) both runs|that implicates the front/i);
  }
});

test("paperwork time needs a separate link to the physical wheel exchange", () => {
  const report = "The car pulled left on the way in and right on the way out. Our work order for the front tire swap was issued before both runs.";
  for (const reply of both(report)) {
    assert.match(reply, /paperwork was prepared before both observations/i);
    assert.match(reply, /did the front wheels actually exchange positions between/i);
  }
  for (const reply of both(report, "Yes.")) assert.match(reply, /same level stretch/i);
});

test("fan state common to both samples cannot substitute for an observed change of airflow", () => {
  for (const status of ["off", "running"]) {
    for (const reply of both("The fan across the condenser remained " + status + " during both readings. Head pressure fell. The vent got colder.")) {
      assert.match(reply, new RegExp(status + " for both samples"));
      assert.match(reply, /high-side pressure fell/i);
      assert.match(reply, /before to after extra airflow/i);
      assert.doesNotMatch(reply, /actual fan operation/i);
    }
  }
});

test("paired comparisons retain multiple changes and distinguish a contradictory record from unknown timing", () => {
  const start = "We ran a shop fan across the condenser.";
  const readings = " Head pressure dropped. The vent got colder.";
  for (const reply of both(start + " Between the readings we raised RPM and lowered the blower speed." + readings)) {
    assert.match(reply, /engine speed and blower setting also changed/i);
    assert.match(reply, /only condenser airflow changed/i);
  }
  const conflict = start + " Between the readings we raised RPM. Engine speed stayed constant." + readings;
  for (const reply of both(conflict)) assert.match(reply, /engine speed as both changed and unchanged/i);
  for (const reply of both(conflict, "Yes.")) assert.match(reply, /engine speed also changed/i);
  for (const reply of both(conflict, "No.")) assert.match(reply, /actual fan operation/i);
  for (const reply of both(start + " Before both readings we increased RPM." + readings)) assert.match(reply, /actual fan operation/i);
  for (const reply of both(start + " Between the readings we raised RPM and replaced another part." + readings))
    assert.doesNotMatch(reply, /actual fan operation|engine speed also changed/i);
});

test("clarifying whether another steering adjustment fell between runs preserves the original pull directions", () => {
  const report = swap + " Now it drifts left on the same road. After the first pass we adjusted the front toe.";
  for (const reply of both(report)) assert.match(reply, /did the toe change between/i);
  for (const reply of both(report, "No.")) assert.match(reply, /both moved/i);
  for (const reply of both(report, "Yes.")) {
    assert.match(reply, /right before the exchange and left afterward/i);
    assert.match(reply, /toe held at specification/i);
  }
});

test("paired voltage drops use branch current and matching path boundaries", () => {
  const first = "I measured 600 mV across the washer pump ground wire at 3 A.";
  for (const reply of both(first + " We cleaned the terminal. Across the same wire I read 0.3 V at 500 mA.")) {
    assert.match(reply, /200 mΩ and 600 mΩ/);
    assert.match(reply, /higher effective resistance/);
  }
  for (const reply of both(first + " I measured 0.1 V across the washer pump feed wire at 3 A."))
    assert.match(reply, /same two endpoints/);
  for (const reply of both(first + " On the same wire I measured 0 V with the washer pump unplugged."))
    assert.match(reply, /0 V unloaded/);
  for (const reply of both(first + " On the same wire I measured 0 V with the washer pump unplugged.", "On the same wire I read 90 mV at 3 A.")) {
    assert.match(reply, /retest on the same path was 0.09 V at 3 A/);
    assert.match(reply, /original unloaded sample/);
  }
  const missing = first + " On the same wire I read 0.3 V with the washer pump commanded on.";
  for (const reply of both(missing)) assert.match(reply, /branch current was measured during the second reading/);
  for (const reply of both(missing, "1500 mA.")) assert.match(reply, /200 mΩ and 200 mΩ/);
  for (const reply of both(missing, "The first reading was at 1500 mA.")) assert.doesNotMatch(reply, /200 mΩ and 200 mΩ/);
});

test("repair timing controls the order of calculations and current clarifications", () => {
  const start = "After cleaning the connector, I measured 0.2 V across the fuel pump feed cable.";
  const pair = start + " Before cleaning it, I measured 0.8 V across the same cable at 4 A.";
  for (const reply of both(pair, "The second reading was at 2 A.")) {
    assert.match(reply, /200 mΩ and 100 mΩ/);
    assert.match(reply, /lower effective resistance/);
  }
  for (const reply of both(start + " After cleaning it, I measured 0.2 V across the same cable at 4 A."))
    assert.match(reply, /do not clearly bracket one connection repair/);
  const text = "i measured 0.8 v across the fuel pump feed cable at 4 a. i measured 0.2 v across the same cable at 4 a.";
  assert.equal(comparativeWorkshopInquiry(text, "which fuse should we check?", []), undefined);
  assert.equal(comparativeWorkshopInquiry(text + " the meter leads were moved.", "what does this show?", []), undefined);
});

test("shared-wire drop requires the current in that conductor at the time of the reading", () => {
  const base = "The blower and horn share a feed cable. I measured 300 mV across the common feed cable.";
  const partial = base + " During that test the horn drew 1 A.";
  for (const answer of both(partial, "5 A.")) assert.match(answer, /60 mΩ/);
  const listed = base + " During that reading the horn drew 1 A and the blower drew 2 A.";
  for (const answer of both(listed, "Yes.")) assert.match(answer, /100 mΩ/);
  for (const answer of both(listed, "No.")) assert.match(answer, /how much current flowed through the common feed cable/i);
  for (const answer of both(base + " During that test the clamp around both the feed and return wires read 0 A.", "5 A."))
    assert.match(answer, /60 mΩ/);
  for (const answer of both("Only the blower and horn share a feed cable. I measured 300 mV across the shared feed cable. Earlier the horn drew 1 A. During that reading the blower drew 2 A."))
    assert.doesNotMatch(answer, /100 mΩ/);
});

test("a junction calculation rejects inconsistent current and mismatched measurement targets", () => {
  const base = "Only the blower and horn share a feed wire. I measured 300 mV across the horn branch wire.";
  const invalid = base + " During that test the common feed carried 4 A and the blower drew 5 A.";
  for (const answer of both(invalid)) {
    assert.match(answer, /total is 4 A/);
    assert.doesNotMatch(answer, /mΩ/);
  }
  for (const answer of both(invalid, "Correction: the shared feed carried 8 A.")) assert.match(answer, /100 mΩ/);
  const valid = base.toLowerCase() + " during that test the horn drew 2 a and the shared feed carried 4 a.";
  const other = comparativeWorkshopInquiry(valid, "what is the resistance of the shared feed wire?", []);
  assert.match(other?.question ?? "", /drop and current.*shared feed wire/);
  assert.doesNotMatch(other?.detail ?? "", /mΩ/);
  assert.equal(comparativeWorkshopInquiry(valid, "what is the replacement cost?", []), undefined);
});


test("junction balance generalizes to complete load lists and withholds underdetermined differences", () => {
  for (const loads of [[0, 0], [0.125, 0.375], [1, 0, 3.5], [0.25, 1.25, 2, 4]]) {
    const currents = loads.map((amps, i) => ({ segment: `branch-${i}`, amps }));
    const branches = currents.map(c => c.segment);
    const total = loads.reduce((a, b) => a + b, 0);
    const closed = { branches, exhaustive: true };
    assert.equal(currentThroughSegment(closed, commonSegment, currents).amps, total);
    for (const c of currents) {
      const remainder = currents.filter(other => other !== c).reverse();
      remainder.push({ segment: commonSegment, amps: total });
      assert.equal(currentThroughSegment(closed, c.segment, remainder).amps, c.amps);
      assert.equal(currentThroughSegment({ branches, exhaustive: false }, c.segment, remainder).amps, undefined);
    }
  }
});

test("a loaded follow-up keeps the wiring description and pairs only the new readings", () => {
  const start = "Only the horn and blower share a feed wire. I measured 0 V across the shared feed wire. During that reading the common feed carried 0 A.";
  for (const answer of both(start, "I measured 0.3 V across the shared feed wire. During that reading the shared feed carried 3 A.")) {
    assert.match(answer, /100 mΩ/);
    assert.doesNotMatch(answer, /unloaded/);
  }
});

test("an unlabeled splice reading can be placed by a follow-up without conflating the two instruments", () => {
  const note = "Only the horn and headlamp share a feed wire. I read 300 mV across the wire near the splice. During that reading the common feed carried 6 A and the horn drew 2 A.";
  for (const reply of both(note)) assert.match(reply, /which conductor did the probes span/i);
  for (const reply of both(note, "Horn branch.")) assert.match(reply, /150 mΩ/);
  for (const reply of both(note, "The common conductor.")) assert.match(reply, /50 mΩ/);
  for (const reply of both(note, "The clamp was on the horn branch.")) assert.doesNotMatch(reply, /150 mΩ/);
  const clamp = "The horn and blower share a feed cable. We read 200 mV across the shared feed cable. During that test the clamp on the wire at the splice read 5 A.";
  for (const reply of both(clamp, "The common conductor.")) assert.match(reply, /40 mΩ/);
  for (const reply of both(clamp, "Horn branch.")) assert.doesNotMatch(reply, /40 mΩ/);
});

test("opportunity for a third return and the identity of the voltage endpoints constrain the calculation", () => {
  const findings = " I recorded 200 mV across the body strap. During that reading the blower drew 5 A and the black wire carried 3 A.";
  for (const reply of both("The blower has only two return paths: the body strap and the black wire." + findings)) assert.match(reply, /100 mΩ/);
  for (const reply of both("The blower has two known return paths: the body strap and the black wire." + findings)) {
    assert.match(reply, /additional return paths/i);
    assert.doesNotMatch(reply, /100 mΩ/);
  }
  const report = ("The blower has only two return paths: the body strap and the black wire." + findings).toLowerCase();
  assert.doesNotMatch(comparativeWorkshopInquiry(report, "what is the combined resistance of both paths?", [])?.detail ?? "", /100 mΩ/);
});

test("a same-wire ratio requires an explicit common location and simultaneous nonzero current", () => {
  const line = "The blower and horn share a feed wire. We measured 150 mV across the wire near the splice.";
  for (const reply of both(line + " Simultaneously the clamp around that same wire read 3 A.")) assert.match(reply, /50 mΩ/);
  for (const reply of both(line + " Earlier the clamp around that same wire read 3 A.")) assert.doesNotMatch(reply, /50 mΩ/);
  for (const reply of both(line + " During that reading the clamp around that same wire read 0 A.")) assert.match(reply, /zero-current reading/i);
});
