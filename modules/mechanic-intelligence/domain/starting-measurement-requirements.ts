export const batteryLoad = {
  readings: [{ id: "loaded-battery-terminal-voltage", unit: "V" }],
  conditions: ["battery-charge-prepared", "battery-temperature-accounted-for", "specified-load-and-duration-used"],
};

export const chargingOutput = {
  readings: [{ id: "battery-side-charging-voltage", unit: "V" }],
  conditions: ["battery-condition-checked", "manufacturer-voltage-test-applies", "specified-charge-mode-and-load-used"],
};

export const starterDrop = {
  readings: [{ id: "positive-circuit-drop", unit: "V" }, { id: "ground-circuit-drop", unit: "V" }],
  conditions: ["slow-crank-reproduced", "both-drops-from-same-attempt", "manufacturer-test-points-used"],
};

export const parkedCurrent = {
  readings: [{ id: "post-wait-battery-discharge-current", unit: "mA" }],
  prerequisiteMinimums: [{ id: "shutdown-wait-duration", unit: "s" }],
  conditions: ["vehicle-parked-in-specified-state", "no-test-induced-wakeups", "specified-current-metric-used"],
};
