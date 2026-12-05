import { VEHICLE_SYSTEM_KNOWLEDGE } from "./vehicle-system-knowledge";

type SystemId = (typeof VEHICLE_SYSTEM_KNOWLEDGE)[number]["id"];

// The original 100 families retain their IDs as the coverage plan grows.
export const mechanic100Plan = {
  "engine-combustion": [
    "cold-start-cylinder-misfire", "warm-idle-misfire", "misfire-under-load", "intermittent-multiple-cylinder-misfire",
    "cranks-without-starting", "stall-at-idle", "low-cylinder-compression", "spark-knock", "cam-crank-correlation",
  ],
  "fuel-delivery": [
    "low-fuel-pressure", "uneven-injector-delivery", "extended-cranking-after-park", "hot-restart-difficulty",
    "fuel-odor-or-visible-leak", "incorrect-or-contaminated-fuel",
  ],
  "air-and-boost": [
    "lean-at-idle", "high-load-lean-condition", "boost-below-request", "boost-above-request",
    "intake-air-measurement-disagreement", "throttle-response-delay",
  ],
  cooling: [
    "repeated-low-coolant", "overheating-at-idle", "overheating-at-speed", "slow-warm-up",
    "intermittent-cooling-fan", "coolant-temperature-reading-disagreement", "coolant-contamination",
  ],
  lubrication: [
    "low-oil-pressure-warning", "oil-level-loss", "oil-leak-after-service", "oil-overfill", "oil-starvation-noise",
  ],
  "starting-charging": [
    "no-crank", "slow-crank", "overnight-battery-discharge", "charging-warning",
    "intermittent-starter-engagement", "battery-test-voltage-conflict", "battery-terminal-voltage-drop",
  ],
  "electrical-electronics": [
    "multiple-module-communication-loss", "intermittent-power-loss", "fuse-repeatedly-opens",
    "water-related-electrical-fault", "ground-reference-instability", "lighting-circuit-failure",
  ],
  "body-interior": ["power-window-inoperative"],
  transmission: [
    "delayed-gear-engagement", "shift-flare", "harsh-shift", "torque-converter-shudder",
    "manual-gear-grind", "clutch-slip", "transmission-temperature-warning",
  ],
  driveline: [
    "outer-joint-click-on-turn", "vibration-on-acceleration", "differential-noise-on-coast",
    "driveshaft-speed-vibration", "driveline-clunk-on-load-reversal", "four-wheel-drive-binding",
  ],
  brakes: [
    "brake-pedal-pulsation", "soft-brake-pedal", "hard-brake-pedal", "brake-pull",
    "brake-grinding", "brake-squeal", "intermittent-abs-warning", "parking-brake-release-failure",
  ],
  "steering-suspension": [
    "heavy-steering", "steering-wander", "steering-wheel-off-center", "clunk-over-bumps",
    "excessive-bounce", "uneven-ride-height", "steering-assist-interruption",
  ],
  "wheels-tires": [
    "repeated-tire-pressure-loss", "speed-related-vibration", "uneven-tire-wear",
    "wheel-bearing-noise", "tire-pressure-warning-with-normal-pressure",
  ],
  hvac: [
    "unequal-vent-temperature", "both-sides-cooling-poorly", "weak-vent-airflow", "blower-inoperative",
    "heater-cold-at-idle", "vent-mode-will-not-change", "evaporator-icing",
  ],
  "exhaust-emissions": [
    "catalyst-efficiency-code", "evap-leak-code", "evap-purge-flow-disagreement",
    "oxygen-sensor-signal-disagreement", "exhaust-leak-or-rattle",
  ],
  diesel: [
    "diesel-filter-loading", "def-warning-or-derate", "diesel-hard-cold-start", "diesel-rail-pressure-disagreement",
  ],
  "high-voltage": [
    "plug-in-charging-interrupted", "ac-only-charging-failure", "high-voltage-isolation-alert",
    "hybrid-ready-mode-unavailable", "electric-power-limitation",
  ],
} as const satisfies Partial<Record<SystemId, readonly string[]>>;

export type Mechanic100System = keyof typeof mechanic100Plan;
export type Mechanic100FamilyId = (typeof mechanic100Plan)[Mechanic100System][number];
