// One selected interpretation supplies both the machine action and the words shown to the technician.
const checks = {
  CHECK_LOADED_PATHS: "Have the shop compare the feed and return voltage drops under the prescribed operating load with the limits for this circuit.",
  CHECK_FEED_UNDER_LOAD: "Have the shop check the positive feed voltage drop under the prescribed operating load against the vehicle procedure.",
  CHECK_RETURN_UNDER_LOAD: "Have the shop check the return voltage drop under the prescribed operating load against the vehicle procedure.",
  LOCALIZE_FEED_LOSS: "Have the shop measure across sections of the positive path under the same load to locate the excess loss.",
  LOCALIZE_RETURN_LOSS: "Have the shop measure across sections of the return path under the same load to locate the excess loss.",
  VERIFY_ISOLATION_THEN_RETEST: "Have the shop isolate the circuit as specified for the vehicle, verify zero voltage, then repeat the resistance measurement at the specified terminals.",
  IDENTIFY_CONFIGURATION_AND_SOURCE: "Identify the installed equipment and applicable service procedure, including the test points and operating load.",
  CLARIFY_MEASUREMENT: "Confirm the meter mode, two test points, load state and applicable vehicle specification.",
} as const;

const interpretations = {
  CAPACITY_UNPROVEN: "The available reading does not establish that the path can carry operating current.",
  RETURN_LESS_SUSPECT: "The reported return loss within the specified limit weakens the case against this section under the tested load.",
  FEED_LESS_SUSPECT: "The reported positive-side loss within the specified limit weakens the case against this section under the tested load.",
  FEED_MORE_SUSPECT: "The reported loaded loss exceeds the specified limit on the feed side, making that path a stronger suspect.",
  RETURN_MORE_SUSPECT: "The reported loaded loss exceeds the specified limit on the return side, making that path a stronger suspect.",
  INVALID_RESISTANCE_TEST: "An external voltage invalidates an ohmmeter reading and can damage the meter.",
  SPECIFICATION_UNKNOWN: "An exact service limit requires the specification for the installed circuit and operating condition.",
  EVIDENCE_INSUFFICIENT: "The available observations do not establish a path comparison.",
} as const;

const plans = {
  capacityBoth: ["CAPACITY_UNPROVEN", "CHECK_LOADED_PATHS"],
  capacityFeed: ["CAPACITY_UNPROVEN", "CHECK_FEED_UNDER_LOAD"],
  capacityReturn: ["CAPACITY_UNPROVEN", "CHECK_RETURN_UNDER_LOAD"],
  returnWithin: ["RETURN_LESS_SUSPECT", "CHECK_FEED_UNDER_LOAD"],
  feedWithin: ["FEED_LESS_SUSPECT", "CHECK_RETURN_UNDER_LOAD"],
  feedAbove: ["FEED_MORE_SUSPECT", "LOCALIZE_FEED_LOSS"],
  returnAbove: ["RETURN_MORE_SUSPECT", "LOCALIZE_RETURN_LOSS"],
  energizedOhms: ["INVALID_RESISTANCE_TEST", "VERIFY_ISOLATION_THEN_RETEST"],
  missingSpec: ["SPECIFICATION_UNKNOWN", "IDENTIFY_CONFIGURATION_AND_SOURCE"],
  unclear: ["EVIDENCE_INSUFFICIENT", "CLARIFY_MEASUREMENT"],
} as const satisfies Record<string, readonly [keyof typeof interpretations, keyof typeof checks]>;

export type CircuitPlanId = keyof typeof plans;
export function pathComparisonPlan(side: "feed" | "return", result: "ABOVE_LIMIT" | "WITHIN_LIMIT"): CircuitPlanId {
  if (side === "return") return result === "ABOVE_LIMIT" ? "returnAbove" : "returnWithin";
  return result === "ABOVE_LIMIT" ? "feedAbove" : "feedWithin";
}

export function circuitTestPlan(id: CircuitPlanId) {
  const [decision, nextTest] = plans[id];
  return { decision, nextTest, interpretation: interpretations[decision], check: checks[nextTest] };
}
