import { pathComparisonPlan, type CircuitPlanId } from "./circuit-test-plan";

const terminals = ["BATTERY_POS", "BATTERY_NEG", "LOAD_FEED", "LOAD_RETURN", "LOOSE_END", "OTHER", "UNKNOWN"] as const;
export const observationChoices = {
  meter: ["VOLTAGE", "RESISTANCE", "CONTINUITY", "UNKNOWN"],
  probeA: terminals, probeB: terminals,
  load: ["OPERATING", "ENERGIZED", "UNLOADED", "ISOLATED", "UNKNOWN"],
  comparison: ["ABOVE_LIMIT", "WITHIN_LIMIT", "NO_COMPARISON"],
  question: ["INTERPRET_TEST", "FEED_CAPACITY", "RETURN_CAPACITY", "CIRCUIT_CAPACITY", "SERVICE_LIMIT", "UNKNOWN"],
} as const;
export type CircuitObservation = { [K in keyof typeof observationChoices]: typeof observationChoices[K][number] };

export function measuredPath(a: CircuitObservation["probeA"], b: CircuitObservation["probeB"]) {
  if ((a === "BATTERY_POS" && b === "LOAD_FEED") || (b === "BATTERY_POS" && a === "LOAD_FEED")) return "feed";
  if ((a === "BATTERY_NEG" && b === "LOAD_RETURN") || (b === "BATTERY_NEG" && a === "LOAD_RETURN")) return "return";
}

export function planForObservation(fact: CircuitObservation): CircuitPlanId {
  const ohms = fact.meter === "RESISTANCE" || fact.meter === "CONTINUITY";
  if (ohms && (fact.load === "ENERGIZED" || fact.load === "OPERATING")) return "energizedOhms";
  if (fact.question === "SERVICE_LIMIT" && fact.comparison === "NO_COMPARISON") return "missingSpec";
  if (fact.question === "UNKNOWN") return "unclear";

  const bench = ohms && fact.load === "ISOLATED";
  const unloadedVoltage = fact.meter === "VOLTAGE" && fact.load === "UNLOADED";
  if ((bench || unloadedVoltage) && fact.comparison === "NO_COMPARISON") {
    if (fact.question === "FEED_CAPACITY") return "capacityFeed";
    if (fact.question === "RETURN_CAPACITY") return "capacityReturn";
    if (fact.question === "CIRCUIT_CAPACITY") return "capacityBoth";
  }
  const side = measuredPath(fact.probeA, fact.probeB);
  if (side && fact.meter === "VOLTAGE" && fact.load === "OPERATING" && fact.comparison !== "NO_COMPARISON"
    && fact.question === "INTERPRET_TEST") return pathComparisonPlan(side, fact.comparison);
  return "unclear";
}
