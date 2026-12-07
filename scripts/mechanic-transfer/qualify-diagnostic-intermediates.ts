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
console.log(JSON.stringify(results, null, 2));
