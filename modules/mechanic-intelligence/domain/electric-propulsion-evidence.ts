import type { DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const hybrid = ["HYBRID", "PLUG_IN_HYBRID"] as const;
const common = {
  reviewTrack: "OWNER_TEST",
  escalation: "Follow active stop warnings. Loss of safe road speed, smoke or damaged high-voltage equipment takes priority.",
} as const;
const safety = "Use existing observations. Leave high-voltage connections closed and live testing to qualified service.";
const inputs = finding("hybrid-start-request-inhibited", "The vehicle may have withheld Ready because it did not recognize a required start input.",
  ["fitted-start-sequence-confirmed", "control-supply-verified-during-request", "required-start-inputs-compared-with-module-data"],
  "The controller records a missing prerequisite during the request and enters Ready when the verified input is restored.",
  "The controller recognizes each required input during the failed start request.", ["toyotaHybridReady"]);
const supply = finding("hybrid-start-control-supply-low", "Loss of low-voltage supply can interrupt the controllers during the Ready request.",
  ["correct-control-supply-identified", "supply-measured-during-start-request", "vehicle-specific-supply-limits-applied"],
  "Supply at the controller falls outside its operating limit during the failed request and restoration allows Ready.",
  "The controller receives the specified supply throughout the failed request.", ["toyotaHybridReady", "toyotaBattery"]);
const charge = finding("propulsion-limited-by-available-charge", "Available traction-battery charge may limit propulsion output.",
  ["power-limit-reason-recorded", "usable-charge-verified-at-event", "applicable-charge-limit-criteria-compared"],
  "The recorded limiting reason and verified charge meet the vehicle's low-charge derating criteria.",
  "The charge and controller records exclude a low-charge limit during the event.", ["nissanPowerLimit"]);
const thermal = finding("propulsion-limited-by-temperature", "A battery or drive-unit temperature limit can reduce available propulsion.",
  ["limiting-controller-and-reason-recorded", "relevant-temperature-input-validated", "temperature-compared-to-applicable-limit-at-event"],
  "The recorded limit agrees with a verified component temperature that meets the fitted system's derating criteria.",
  "The validated temperatures and limit reason exclude thermal derating during the event.", ["nissanPowerLimit"]);
const fault = finding("propulsion-limited-by-system-fault", "A propulsion-system fault can limit output even with adequate charge.",
  ["full-event-and-controller-record-preserved", "commanded-limit-linked-to-active-fault", "vehicle-specific-fault-isolation-completed"],
  "Qualified testing confirms the fault responsible for the controller's output restriction.",
  "The recorded restriction is attributable to a verified operating limit and the suspected fault is excluded by testing.", ["nissanPowerLimit"]);

export const electricPropulsionEvidence = {
  "hybrid-ready-mode-unavailable": {
    ...common, architectures: hybrid, competencyIds: ["loaded-circuit-behavior", "charging-and-energy-management"], relatedSystems: ["starting-charging", "electrical-electronics"],
    title: "Check whether the hybrid entered Ready",
    requirements: ["A hybrid can be ready to move with the engine silent. Keep it secured in Park and use the Ready indicator and exact dash message to tell which state it reached."],
    symptomVariants: ["hybrid won't go into ready", "hybrid won't enter ready mode", "hybrid ready light stays off", "Prius ready light won't come on", "Prius won't go into ready", "hybrid ready mode unavailable", "hybrid won't go ready", "hybrid won't start", "hybrid will not enter ready", "hybrid ready light won't come on"],
    hypotheses: [inputs, supply],
    checks: [
      technicianCheck("distinguish-hybrid-start-inputs-and-supply", "From the last attempt, note whether Ready lit, whether the dash dimmed, and any brake, key or Park message. If Ready stays off, have hybrid service check start authorization and the low-voltage supply during the request.",
        "Use the start sequence in the owner’s manual. Keep the vehicle parked and leave the traction system closed.", safety, [inputs, supply]),
      technicianCheck("review-hybrid-control-power-at-request", "A dimming or restarting dash points the next check toward the 12-volt supply. Have the shop check the battery, connections and supply at the controls during the Ready request.",
        "A dash reset alone cannot distinguish a discharged battery from a bad connection.", safety, [supply]),
    ],
    verifiedFinding: "The recognized start inputs and measured controller supply are compared during the same failed request.",
  },
  "electric-power-limitation": {
    ...common, architectures: [...hybrid, "BATTERY_ELECTRIC"], competencyIds: ["driveability-observations"], relatedSystems: ["cooling", "electrical-electronics"],
    title: "Identify why electric propulsion power is limited",
    requirements: ["A turtle indicator or reduced-power message can accompany low charge, a temperature limit or a propulsion fault. Follow the exact display and note the charge and temperature warnings from that event."],
    symptomVariants: ["EV reduced power", "EV has reduced power", "EV turtle light", "EV shows a turtle icon", "EV says power reduced", "EV shows reduced power", "Leaf shows a turtle light", "electric propulsion power limited", "electric vehicle power is limited", "turtle mode on my EV", "EV power limited", "EV system cold power reduced", "EV system hot power reduced", "turtle light on my Leaf"],
    hypotheses: [charge, thermal, fault],
    checks: [
      technicianCheck("identify-electric-output-limit", "Save the full warning and charge level from the same event. If the reason is unclear or power stays limited, have EV service read the recorded reason and related faults before choosing a repair.",
        "If you cannot keep a safe speed, pull over safely and arrange roadside assistance.", safety, [charge, thermal, fault]),
      technicianCheck("review-low-charge-limit", "Follow the vehicle’s low-charge instructions. If already parked safely and the vehicle permits charging, record whether the limit clears after a normal charge. If stranded, arrange roadside assistance.",
        "A charge percentage alone cannot establish battery condition or usable capacity.", safety, [charge]),
      technicianCheck("review-thermal-limit", "Follow the vehicle’s temperature warning. Have the shop compare the recorded limit with the battery or drive-unit temperature at that time if the warning persists or returns.",
        "Ambient weather alone cannot establish pack temperature. Keep cooling and high-voltage systems closed.", safety, [thermal]),
      technicianCheck("review-persistent-electric-drive-limit", "A persistent limit or service warning calls for an EV-qualified shop to read the propulsion controller’s reason and event data and check the recorded fault under the manufacturer’s procedure.",
        "Save the messages before anything is cleared. A warning alone cannot identify a failed traction battery.", safety, [charge, thermal, fault]),
    ],
    verifiedFinding: "Charge, validated temperature and any active fault are matched to the controller's limiting reason at the event.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
