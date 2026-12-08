// Development interventions only. Values below are the evaluator's observations.
// Call the same domain operations the application calls, omitting NLP and provider selection.
import assert from "node:assert/strict";
import { planActuatorCheck } from "../../modules/mechanic-intelligence/domain/actuator-provenance";
import { actuatorCapture, assessActuatorCapture } from "../../modules/mechanic-intelligence/domain/actuator-capture";
import { interventionResult } from "../../modules/mechanic-intelligence/domain/intervention-result";
import { describeOrderedReadings } from "../../modules/mechanic-intelligence/domain/ordered-readings";

const results = [];
for (const [panel, values, location, other] of [
  ["replay", [23.91, 23.88, 23.90], 2, 3],
  ["transfer", [21.20, 21.24, 21.22], 1, 4],
] as const) {
  const command = planActuatorCheck("POSITION", new Set(["TARGET"]));
  assert.equal(command.decision, "REQUEST_RESPONSE");
  results.push({ panel, domain: "A2", operation: "planActuatorCheck", finding: command.decision });
  const statistic = describeOrderedReadings("readings: " + values.join(", ") + " mm", "what is the spread?");
  assert.equal(statistic?.title, panel === "replay" ? "Spread: 0.03 mm." : "Spread: 0.04 mm.");
  results.push({ panel, domain: "A5", operation: "describeOrderedReadings", finding: statistic!.title });
  // Only the numeric panel supplies a common scale. A stationary door with
  // an unspecified starting position cannot be promoted to a numeric mismatch.
  const at = "2026-12-07T00:00:00.100Z";
  const base = { actuatorId: "air-door", at };
  const target = { ...base, channelId: "target", originId: "controller", role: "TARGET",
    ...(panel === "replay" && {position:{scaleId:"travel",state:"75-percent"}}) };
  const physical = { ...base, channelId: "independent", originId: "witness", role: "PHYSICAL", method:"DIRECT_VISUAL",
    ...(panel === "replay" && {position:{scaleId:"travel",state:"15-percent"}}) };
  const comparison = assessActuatorCapture(actuatorCapture.parse({ ...base, version:1, question:"POSITION",
    vehicleRef:"development",captureId:panel,samples:[target,physical] })).commandComparison;
  assert.equal(comparison?.agrees, panel === "replay" ? false : undefined);
  results.push({panel, domain:"A7", operation:"assessActuatorCapture", finding:comparison ?? "comparable endpoints unavailable"});
  const outcome = interventionResult([location, other], ["coil exchange"], {location,changed:false});
  assert.equal(outcome, "unchanged");
  results.push({panel, domain:"A8", operation:"interventionResult", finding:outcome});
}


// A location change only discriminates hypotheses under comparable conditions.
// The expected findings here are assigned before invoking the production operation.
for (const [first, second] of [["left", "right"], ["inlet", "outlet"], ["3", "7"]]) {
  const baseline = { load: "loaded", temperature: "warm" };
  for (const [retest, expected] of [
    [{ temperature: "warm", load: "loaded" }, "single-change"],
    [{ temperature: "warm", load: "idle" }, "incomparable"],
    [{ load: "loaded" }, "missing"],
  ] as const) {
    const outcome = interventionResult([first, second], ["exchange"], {location:second, changed:true}, {baseline, retest});
    assert.equal(outcome, expected);
    results.push({ panel: first + "/" + second, domain: "intervention", operation: "interventionResult", finding: outcome });
  }
  assert.equal(interventionResult([first], [], {location:first,changed:true}), "missing");
}

console.log(JSON.stringify(results, null, 2));
