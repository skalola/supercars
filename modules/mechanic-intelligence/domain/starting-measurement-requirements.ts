export const batteryLoad = {
  readings: [{ id: "loaded-battery-terminal-voltage", unit: "V" }],
  conditions: ["battery-charge-prepared", "battery-temperature-accounted-for", "specified-load-and-duration-used"],
};

export const chargingOutput = {
  readings: [{ id: "battery-side-charging-voltage", unit: "V" }],
  conditions: ["battery-condition-checked", "manufacturer-voltage-test-applies", "specified-charge-mode-and-load-used"],
};
