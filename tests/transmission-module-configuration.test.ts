import assert from "node:assert/strict";
import test from "node:test";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import type { ConfigurationVehicle } from "@/modules/mechanic-intelligence/domain/transmission-module-configuration";

const car = "2018 Nissan Maxima CVT. ";
const only = "Only the TCM was replaced.";
const plan = " What setup is required?";
const status = " Is the setup complete?";
const online = "My replacement TCM communicates.";
function evaluate(inquiry: string, followUp?: string, selected: ConfigurationVehicle = {}) {
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp }, selected);
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], selected)!.guidance;
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(shop.result.answer, owner.title);
  return { owner, ...shop.result };
}

test("selects the correct data source and learns for the parts actually replaced", () => {
  const transfer = evaluate(car + only + plan);
  assert.match(transfer.explanation, /original controller/);
  assert.match(transfer.explanation, /G-sensor/);
  const valve = evaluate(car + "The TCM and valve body were replaced." + plan);
  assert.match(valve.explanation, /newly fitted hardware/);
  assert.match(valve.explanation, /clutch-point/);
  const assembly = evaluate(car + "The TCM and complete transmission were replaced." + plan);
  assert.doesNotMatch(assembly.explanation, /clutch-point|G-sensor/);
  assert.match(assembly.explanation, /select learning/);
  assert.doesNotMatch(evaluate("2016 Nissan Juke CVT. " + only + plan).explanation, /G-sensor/);
  const missing = evaluate(car + only + " The original module was unreadable." + plan);
  assert.match(missing.owner.question ?? "", /saved before replacement/);
  assert.equal(evaluate(car + online + plan).answer, null);
});

test("requires compatible vehicle, variant, scope and installed transmission", () => {
  for (const identity of ["2018 Nissan Rogue Hybrid CVT", "2018 Nissan Rogue gasoline CVT", "2024 Nissan Maxima CVT",
    "2018 Nissan Altima Coupe CVT", "2018 Nissan NV200 Taxi CVT", "2018 Nissan Maxima (L33) CVT", "2018 Nissan Maxima manual"]) {
    assert.equal(evaluate(identity + ". " + only + plan).answer, null, identity);
  }
  assert.equal(evaluate(only + plan, undefined, { makeSlug: "nissan", modelSlug: "maxima", year: 2018 }).answer, null);
  assert.match(evaluate(only + plan, "It has a CVT.", { makeSlug: "nissan", modelSlug: "maxima", year: 2018 }).answer ?? "", /saved calibration/);
  assert.equal(evaluate(car + only + plan, undefined, { makeSlug: "ferrari", modelSlug: "f430", year: 2008 }).answer, null);
  assert.equal(evaluate(car + only + status, "The TCM and valve body were replaced.").answer, null);
});

test("reports only the documented steps and preserves remaining unknowns", () => {
  const start = car + only + " The donor module communicates." + status;
  assert.match(evaluate(start).explanation, /reachable/);
  const partial = evaluate(start, "G-sensor learning completed. Select learning completed.");
  assert.equal(partial.answer, null);
  assert.doesNotMatch(partial.explanation, /G-sensor learning|select learning/);
  assert.match(partial.explanation, /clutch-point/);
  const record = "The shop confirmed original CVT calibration data were transferred. G-sensor learning completed. Clutch-point learning completed. Select learning completed.";
  assert.match(evaluate(start, record).answer ?? "", /cover the listed CVT calibration steps/);
  assert.equal(evaluate(start, "On another car " + record).answer, null);
  const ids = online + " The VIN-specific procedure specifies calibration ID ABC-12. The replacement TCM reports calibration ID ABC-13.";
  assert.equal(evaluate(ids + " Does the calibration ID match?").answer, "The reported calibration IDs differ");
  assert.equal(evaluate(ids.replace("ABC-13", "ABC-12") + status).answer, null);
  assert.match(aseTaskCoverage().topics.flatMap(t => t.tasks).find(t => t.id === "A2.A.25")?.evidence?.id ?? "", /replacement-configuration/);
});
