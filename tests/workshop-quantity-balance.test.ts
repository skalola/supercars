import assert from "node:assert/strict";
import test from "node:test";
import { workshopQuantityBalance } from "../modules/mechanic-intelligence/domain/workshop-quantity-balance";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const circuit = "The battery posts read 13.2 V. Battery positive to pump positive drops 300 mV; pump negative to battery negative drops 1.1 V.";
const voltageQuestion = "How much voltage reaches the pump?";
const mass = "The shop recovered 0.48 kg of refrigerant. The label calls for 530 g.";
const chargeQuestion = "How much was the charge short?";

function replies(inquiry: string, followUp?: string) {
  const turns = replayConsumerDiagnosticCase({ symptom: inquiry, observations: followUp ? [followUp] : [],
    evidence: [], fitment: [], make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN" });
  const owner = turns.at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  return [[owner.title, owner.detail, owner.question].join(" "), [shop.result.answer, shop.result.explanation].join(" ")];
}

test("load voltage requires the same operating condition, which can be supplied later", () => {
  const inquiry = circuit + " " + voltageQuestion;
  for (const reply of replies(inquiry)) assert.match(reply, /same steady load\?/);
  for (const reply of replies(inquiry, "All three readings were taken under the same steady load.")) {
    assert.match(reply, /11\.8 V/);
    assert.match(reply, /return \(ground\) side loses more/);
  }
});

test("circuit balance does not mix loads, test events, or conflicting readings", () => {
  const loaded = "In one loaded test " + circuit;
  for (const report of [loaded.replace("pump negative", "fan negative"),
    loaded.replace("pump negative", "later with the pump off, pump negative"),
    loaded + " The battery posts read 12.4 V.", loaded.replace("drops 1.1 V", "might drop 1.1 V")]) {
    assert.equal(workshopQuantityBalance(report + " " + voltageQuestion), undefined);
  }
  const impossible = loaded.replace("300 mV", "14 V");
  for (const reply of replies(impossible + " " + voltageQuestion)) assert.match(reply, /losses exceed/);
});

test("complete recovery can resolve an outstanding charge comparison on both paths", () => {
  const inquiry = mass + " " + chargeQuestion;
  for (const reply of replies(inquiry)) assert.match(reply, /complete refrigerant recovery\?/);
  for (const reply of replies(inquiry, "Recovery was complete.")) {
    assert.match(reply, /50 g below/);
    assert.match(reply, /cannot locate a leak or establish compressor performance/);
  }
  for (const reply of replies(inquiry, "Recovery was incomplete.")) {
    assert.match(reply, /partial recovery cannot establish/);
    assert.doesNotMatch(reply, /50 g below/);
  }
});

test("unsupported mass units, tolerance bands, proposed actions and duplicate labels are not exact balances", () => {
  const full = mass + " Recovery was complete.";
  for (const report of [full.replace("0.48 kg", "480 ml"), full.replace("530 g", "530 ± 30 g"),
    full.replace("The shop recovered", "The shop plans to recover"), full + " The label calls for 440 g.",
    full.replace("Recovery was complete.", "Recovery was not confirmed.")]) {
    assert.equal(workshopQuantityBalance(report + " " + chargeQuestion), undefined);
  }
  assert.equal(workshopQuantityBalance(full + " What is the compressor part number?"), undefined);
});

test("a missing drop can be supplied by its endpoints without repeating the shop note", () => {
  const inquiry = "Under the same steady load I measured 12.5 V across the battery posts. From the fan ground to the negative post I lost 400 mV. What voltage reaches the fan?";
  for (const reply of replies(inquiry)) assert.match(reply, /battery positive to fan positive/);
  for (const reply of replies(inquiry, "Under that same load, from the positive battery post to the fan feed we measured 1.1 V.")) {
    assert.match(reply, /11 V/);
    assert.match(reply, /feed \(positive\) side loses more/);
  }
  for (const change of ["In a single loaded test from the positive post to the fan feed I measured 1 V.",
    "From the positive post to the pump feed I measured 1 V.", "From the fan feed to the positive post I measured 1 V."]) {
    assert.equal(workshopQuantityBalance(inquiry, [change]), undefined);
  }
});

test("a reading is tied to the operating device, meter location and source role", () => {
  const record = "All three measurements were captured together with the pump running steadily. Across the battery posts we recorded 13 V. From the pump ground to the negative post we measured 500 mV, and from the positive post to the pump feed we measured 250 mV.";
  for (const reply of replies(record + " How much voltage reaches the pump?")) assert.match(reply, /12.25 V/);
  for (const changed of [record.replace("pump running", "fan running"), record.replace("we recorded", "we lost"),
    record.replace("we measured 500", "we might have measured 500"), record.replace("250 mV", "250 mV or 150 mV")]) {
    assert.equal(workshopQuantityBalance(changed + " How much voltage reaches the pump?"), undefined);
  }
  assert.equal(workshopQuantityBalance(record + " What voltage reaches the fan?"), undefined);
});

test("a machine weight must refer to refrigerant recovered from the vehicle", () => {
  const record = "The A/C sticker specifies 0.6 kg. The machine finished a documented partial recovery and weighed 420 g of refrigerant from the vehicle.";
  for (const reply of replies(record + " How much was the charge short?")) {
    assert.match(reply, /partial recovery cannot establish/);
    assert.doesNotMatch(reply, /180 g below/);
  }
  for (const changed of [record.replace("the vehicle", "a supply bottle"), record.replace("finished", "will finish"),
    record.replace("refrigerant", "oil"), record.replace("and weighed", ". Weighed")]) {
    assert.equal(workshopQuantityBalance(changed + " How much was the charge short?"), undefined);
  }
});

test("compact meter entries bind arrow direction, device and load to a single log", () => {
  const record = "The fan is running. Same time, meter log: batt posts=13.2 V; fan-→B- post=700 mV; B+ post→fan+=0.3 V.";
  for (const reply of replies(record + " What voltage reaches the fan?")) {
    assert.match(reply, /12.2 V/);
    assert.match(reply, /return \(ground\) side loses more/);
  }
  for (const changed of [record.replace("fan-→B- post", "B- post→fan-"), record.replace("B+ post→fan+", "B+ post→pump+"),
    record.replace("700 mV", "-700 mV"), record.replace("B+ post→fan+", "B+ post→fan-"), record.replace("13.2 V", "12 or 13.2 V")]) {
    assert.equal(workshopQuantityBalance(changed + " What voltage reaches the fan?"), undefined);
  }
  for (const reply of replies(record.replace("The fan is running. ", "") + " What voltage reaches the fan?")) assert.match(reply, /same steady load/);
});

test("a missing path on a simultaneous log can be supplied under the same load", () => {
  const initial = "The fan is running. Same instant, meter log: batt posts 12 V, B+ post to fan + 0.4 V. What voltage reaches the fan?";
  for (const reply of replies(initial)) assert.match(reply, /fan ground to battery negative/);
  for (const reply of replies(initial, "From the fan ground to the negative post I measured 200 mV under that same load.")) assert.match(reply, /11.4 V/);
});

test("a ticket signoff must describe completed refrigerant recovery", () => {
  const ticket = "AC ticket: factory fill 700 g. We pulled out 0.6 kg. The technician confirmed all the refrigerant was recovered.";
  for (const reply of replies(ticket + " How many grams low was it?")) assert.match(reply, /100 g below/);
  for (const bad of [ticket.replace("confirmed", "did not confirm"), ticket.replace("was recovered", "should be recovered"),
    ticket.replace("0.6 kg", "0.6 kg of oil"), ticket.replace("pulled out", "plan to pull out")]) {
    assert.equal(workshopQuantityBalance(bad + " How many grams low was it?"), undefined);
  }
  const unspecified = "AC ticket: factory fill 700 g. We pulled out 0.6 kg. Recovery was complete. How many grams low was it?";
  for (const reply of replies(unspecified)) assert.match(reply, /Was the removed material refrigerant/);
  for (const reply of replies(unspecified, "It was refrigerant.")) assert.match(reply, /100 g below/);
});

test("cable labels preserve the difference between conditional and confirmed load voltage", () => {
  const inquiry = "The fan is running. Simultaneous multimeter readings: return cable loss=500 mV; battery voltage=13 V; feed cable loss=0.3 V. What voltage reaches the fan?";
  for (const text of replies(inquiry)) {
    assert.match(text, /If the losses cover the complete feed and return paths/);
    assert.match(text, /would leave 12.2 V/);
    assert.match(text, /Did the cable measurements span/);
  }
  for (const text of replies(inquiry, "Yes.")) {
    assert.match(text, /12.2 V across the fan/);
    assert.doesNotMatch(text, /would leave/);
  }
  for (const text of replies(inquiry, "Only one connector.")) {
    assert.match(text, /voltage at the device remains unknown/);
    assert.doesNotMatch(text, /12.2 V/);
  }
  for (const changed of [inquiry.replace("return cable", "feed cable"),
    inquiry.replace("0.3 V", "0.3 V or 1 V"), inquiry.replace("feed cable loss", "feed cable target"),
    inquiry.replace("voltage reaches the fan", "voltage reaches the pump")]) {
    assert.equal(workshopQuantityBalance(changed), undefined);
  }
});

test("a one-line recovery sheet separates recorded fields from suggestions in the question", () => {
  const ticket = "Air con recovery record says spec: 500 g, recovered refrigerant from vehicle: 0.45 kg";
  const ask = "Is that 250 g short, and does it locate a leak?";
  for (const text of replies(ticket + ", all refrigerant recovered. " + ask)) {
    assert.match(text, /50 g below the label/);
    assert.doesNotMatch(text, /250 g short/);
  }
  for (const text of replies(ticket + ". " + ask)) assert.match(text, /complete refrigerant recovery\?/);
  for (const bad of [ticket + ", all refrigerant recovered, recovery was partial",
    ticket.replace("from vehicle", "from a supply cylinder"), ticket + ", spec 600 g",
    ticket.replace("recovered refrigerant", "expected refrigerant"), ticket.replace("500 g", "500 ± 20 g")]) {
    assert.equal(workshopQuantityBalance(bad + ". " + ask), undefined);
  }
});

test("unitless readings retain separate unit, load and path questions across turns", () => {
  const inquiry = "Pump buzzing steadily. My tech wrote '13.5 at batt / 0.45 lost up front / 0.25 on the way back'. Can those notes tell me what the pump got?";
  for (const text of replies(inquiry)) {
    for (const fact of [/in volts/, /same loaded test/, /complete feed and return/]) assert.match(text, fact);
    assert.doesNotMatch(text, /12.8 V/);
  }
  for (const text of replies(inquiry, "All readings were in volts.")) {
    assert.match(text, /same loaded test/);
    assert.doesNotMatch(text, /confirm the unlabeled numbers are in volts|12.8 V/);
  }
  for (const text of replies(inquiry, "Yes.")) assert.match(text, /12.8 V across the pump/);
  const conflicting = inquiry.replace("0.45 lost", "450 mV lost");
  assert.equal(workshopQuantityBalance(conflicting, ["All readings were in volts."]), undefined);
  for (const text of replies(conflicting, "Yes.")) assert.match(text, /12.8 V across the pump/);
  for (const bad of [inquiry.replace("at batt", "at tire"), inquiry.replace("0.45 lost", "0.45 A lost"),
    inquiry.replace("0.25", "-0.25"), inquiry.replace("what the pump got", "what the fan got")]) {
    assert.equal(workshopQuantityBalance(bad), undefined);
  }
});

test("a reported total binds to the preceding removal from this car", () => {
  const remove = "The A/C shop pulled 400 grams out of the vehicle.";
  const full = "They said that was all that was in it.";
  const spec = "The label on the vehicle calls for 550 g of refrigerant.";
  const ask = "How many grams light was it?";
  for (const text of replies([remove, full, spec, ask].join(" "))) assert.match(text, /150 g below/);
  for (const text of replies([remove, "They said that was only part of what was in it.", spec, ask].join(" "))) {
    assert.match(text, /partial recovery/);
    assert.doesNotMatch(text, /150 g below/);
  }
  for (const invalid of [[remove, spec, full], [remove.replace("vehicle", "supply cylinder"), full, spec],
    [remove, "They said that might be everything that was in it.", spec], [remove, full, "Recovery was incomplete.", spec]]) {
    assert.equal(workshopQuantityBalance([...invalid, ask].join(" ")), undefined);
  }
});

test("explicit uncertainty refers to the recorded field order and survives partial follow-ups", () => {
  const inquiry = "My fan note says 300 mV on the return, 13 at the battery and 450 on the feed. I'm unsure whether the last two readings were volts or millivolts. How much voltage reaches the fan?";
  for (const answer of replies(inquiry)) {
    assert.match(answer, /source and feed readings/);
    assert.match(answer, /same loaded test/);
    assert.match(answer, /complete feed and return/);
  }
  for (const answer of replies(inquiry, "Yes.")) assert.match(answer, /volts or millivolts/);
  for (const answer of replies(inquiry, "The battery reading was in volts.")) {
    assert.match(answer, /feed reading in volts or millivolts/);
    assert.doesNotMatch(answer, /source and feed readings/);
  }
  const confirmation = "The battery reading was in volts. Both drops were in millivolts. All three readings were taken under the same steady load. Both drops span the full feed and return paths.";
  for (const answer of replies(inquiry, confirmation)) assert.match(answer, /12.25 V across the fan/);
  assert.equal(workshopQuantityBalance(inquiry, [confirmation.replace("in millivolts", "in volts")]), undefined);
  assert.equal(workshopQuantityBalance(inquiry.replace("the fan?", "the pump?")), undefined);
});

test("qualitative recovery evidence can answer a shortage question without an exact recovered mass", () => {
  const inquiry = "They recovered roughly half a pound of refrigerant but left some in the system. How much refrigerant was missing?";
  for (const answer of replies(inquiry)) {
    assert.match(answer, /part of the original charge/);
    assert.doesNotMatch(answer, /\d+\s*g\b/);
  }
  for (const changed of [inquiry.replace("left some", "might have left some"),
    inquiry.replace("left some", "did not leave any"), inquiry.replace("in the system", "in a supply cylinder"),
    inquiry.replace("of refrigerant", "of oil"), inquiry.replace("system.", "system. Recovery was complete.")]) {
    assert.equal(workshopQuantityBalance(changed), undefined);
  }
});
