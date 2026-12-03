import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { extractDiagnosticCodes } from "@/modules/mechanic-intelligence/domain/diagnostic-code-reference";
import { findVehicleDiagnosticReferences, type DiagnosticVehicleIdentity } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";

type Outcome = "MATCH" | "POSSIBLE" | "NO_MATCH" | "SAFETY_FIRST";
type Case = {
  id: string;
  message: string;
  selected?: DiagnosticVehicleIdentity;
  expect: Outcome;
  expectedLabels?: readonly string[];
};

const ascent = { makeSlug: "subaru", modelSlug: "ascent", year: 2024 };
const mazda = { makeSlug: "mazda", modelSlug: "cx-90", year: 2024, vin: "JM3KKDHC0R1161690" };
const subaruLabel = "Subaru bulletin 16-151-24R — Ascent shudder during braking with A/C on";
const mazdaLabel = "Mazda bulletin 07-005/24 — CX-90 center vent temperature difference";
const subaru = ["It lurches when I step on the brake with A/C engaged.", "Originally sold in the United States."].join(" ");
const uneven = "Both central dash registers are open: the driver side is icy and the passenger side is toasty. U.S. market.";
const cases: readonly Case[] = [
  { id: "ascent-literal", selected: ascent, message: "U.S. market. It shudders while braking with the A/C on.", expect: "MATCH", expectedLabels: [subaruLabel] },
  { id: "ascent-lurch", selected: ascent, message: subaru, expect: "MATCH", expectedLabels: [subaruLabel] },
  { id: "ascent-jolt", selected: ascent, message: "U.S. market. It jolts while braking with the A/C on.", expect: "MATCH", expectedLabels: [subaruLabel] },
  { id: "ascent-market-unasked", selected: ascent, message: "I feel a lurch when my foot is on the brake with the AC engaged. It jerks when I tap the brakes.", expect: "POSSIBLE", expectedLabels: [subaruLabel] },
  { id: "ascent-no-air-conditioning", selected: ascent, message: "U.S. market. It jolts while braking with A/C switched off.", expect: "NO_MATCH" },
  { id: "ascent-climate-ambiguous", selected: ascent, message: "U.S. market. It shudders while braking with climate control on.", expect: "NO_MATCH" },
  { id: "ascent-two-ac-states", selected: ascent, message: "U.S. market. It jerks when braking with A/C enabled. It happens with A/C disabled if I am in traffic.", expect: "NO_MATCH" },
  { id: "ascent-either-ac-state", selected: ascent, message: "U.S. market. It shudders while braking with the A/C on or off.", expect: "NO_MATCH" },
  { id: "ascent-negated-symptom", selected: ascent, message: "U.S. market. I never feel a jolt while braking with the A/C on.", expect: "NO_MATCH" },
  { id: "ascent-other-speed-condition", selected: ascent, message: "U.S. market. It jolts going uphill with AC engaged, never when I step on the brake.", expect: "NO_MATCH" },
  { id: "ascent-brake-not-used", selected: ascent, message: "U.S. market. It jolts with A/C enabled while coasting without stepping on the brakes.", expect: "NO_MATCH" },
  { id: "ascent-market-conflict", selected: ascent, message: "I feel a jolt while braking with A/C on. Originally sold in Canada. Now in the U.S.", expect: "NO_MATCH" },
  { id: "ascent-market-built-in", selected: ascent, message: "Built in the United States. It shudders while braking with A/C on.", expect: "POSSIBLE", expectedLabels: [subaruLabel] },
  { id: "ascent-selection-conflict", selected: { ...ascent, year: 2023 }, message: `2024 Subaru Ascent. ${subaru}`, expect: "NO_MATCH" },
  { id: "ascent-urgent", selected: ascent, message: `${subaru} The brake pedal went to the floor.`, expect: "SAFETY_FIRST" },
  { id: "mazda-literal", selected: mazda, message: "U.S. market. Left and right center vents blow different temperatures.", expect: "MATCH", expectedLabels: [mazdaLabel] },
  { id: "mazda-registers", selected: mazda, message: uneven, expect: "MATCH", expectedLabels: [mazdaLabel] },
  { id: "mazda-hotter", selected: mazda, message: "U.S. market. The left center vent is hotter than the right.", expect: "MATCH", expectedLabels: [mazdaLabel] },
  { id: "mazda-missing-production", selected: { ...mazda, vin: undefined }, message: uneven, expect: "POSSIBLE", expectedLabels: [mazdaLabel] },
  { id: "mazda-excluded-production-vin", selected: { ...mazda, vin: "JM3KKDHC0R1161691" }, message: uneven, expect: "NO_MATCH" },
  { id: "mazda-excluded-production-date", selected: mazda, message: `${uneven} Built 2024-03-06.`, expect: "NO_MATCH" },
  { id: "mazda-rear-vents", selected: mazda, message: uneven.replace("central dash registers", "rear center vents"), expect: "NO_MATCH" },
  { id: "mazda-different-setpoints", selected: mazda, message: "U.S. market. Driver side set to cold, passenger side set to warm. Central air registers open.", expect: "NO_MATCH" },
  { id: "mazda-equivalent-temperature", selected: mazda, message: `${uneven} Both vents blow the same.`, expect: "NO_MATCH" },
  { id: "mazda-identity-absent", message: uneven, expect: "NO_MATCH" },
];

function evaluateCase(test: Case, wording: "NORMALIZED" | "LITERAL", immediate: boolean) {
  const references = immediate ? [] : findVehicleDiagnosticReferences(test.message, extractDiagnosticCodes(test.message), test.selected, undefined, wording);
  const actual: Outcome = immediate ? "SAFETY_FIRST" : !references.length ? "NO_MATCH"
    : references.some(({ missingDetails }) => !missingDetails.length) ? "MATCH" : "POSSIBLE";
  const labels = references.map(({ label }) => label);
  return { actual, labels, correct: actual === test.expect && labels.length === (test.expectedLabels?.length ?? 0)
    && labels.every((label) => test.expectedLabels?.includes(label)) };
}

export function runSyntheticMechanicRetrieval() {
  const results = cases.map((test) => {
    const immediate = getConsumerGuidance(test.message, undefined, test.selected).urgency === "IMMEDIATE";
    return { id: test.id, expected: test.expect, literal: evaluateCase(test, "LITERAL", immediate), normalized: evaluateCase(test, "NORMALIZED", immediate) };
  });
  function summarize(mode: "literal" | "normalized") {
    return {
      exact: results.filter((entry) => entry[mode].correct).length,
      incorrectReferences: results.filter((entry) => entry[mode].labels.length && !entry[mode].correct).length,
      missedMatches: results.filter((entry) => (entry.expected === "MATCH" || entry.expected === "POSSIBLE") && !entry[mode].labels.length).length,
    };
  }
  return { mode: "SYNTHETIC", revision: "scoped-retrieval-v1", cases: results.length,
    literal: summarize("literal"), normalized: summarize("normalized"), results };
}
