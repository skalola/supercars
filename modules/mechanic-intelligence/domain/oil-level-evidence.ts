import type { DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";
import { technicianCheck, verifiedDiagnosticHypothesis as finding } from "./verified-diagnostic-hypothesis";

const engineOil = {
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
  competencyIds: ["oil-circulation"], relatedSystems: ["engine-combustion"], reviewTrack: "OWNER_TEST",
  escalation: "Stop safely and switch off for an active engine oil-pressure warning. Arrange assistance for rapid oil loss.",
} as const;
const safety = "Keep clear of hot components. Leave under-vehicle inspection and fluid correction to qualified service.";
const external = finding("active-engine-oil-leak", "Engine oil may be escaping from an external sealing surface.",
  ["fluid-identified-as-engine-oil", "old-residue-distinguished", "source-traced-during-relevant-conditions"],
  "Fresh oil is traced to the leaking interface.", "The suspected interface stays dry under the conditions that produced the leak.",
  ["gmOilLeakIsolation", "detroitServiceLeak"]);
const consumption = finding("excess-internal-oil-consumption", "The engine may be using oil internally at an excessive rate.",
  ["matched-oil-level-method", "distance-and-top-ups-documented", "external-loss-excluded", "applicable-consumption-criteria-used"],
  "The documented loss exceeds the applicable consumption allowance after checking for external loss.",
  "The measured consumption falls within the applicable range.", ["gmOilUseAndDilution"]);
const spill = finding("residual-oil-from-service", "Oil spilled during service may reach the ground later.",
  ["fresh-service-location-identified", "old-residue-removed", "first-wet-point-rechecked"],
  "The shop traces the spots to service residue and finds no fresh leak on reinspection.",
  "Fresh oil reappears at an identified leak source after residual oil is removed.", ["detroitServiceLeak"]);
const fill = finding("excess-engine-oil-added", "The quantity added during service or top-up may have left the engine above its specified range.",
  ["correct-oil-level-method", "applicable-service-fill-confirmed", "quantity-added-verified", "level-compared-before-and-after-fill"],
  "A verified excess fill accounts for the high level immediately after filling.",
  "Records show the correct level after the fill and a subsequent rise without oil being added.", ["gmOilUseAndDilution", "kiaOilLevelRange"]);
const dilution = finding("fuel-dilution-raises-oil-level", "Fuel entering the engine oil may raise the level between services.",
  ["correct-oil-level-method", "rise-without-top-up-documented", "representative-sample-tested", "fuel-dilution-verified-against-applicable-criteria"],
  "A documented rise and a qualified oil-sample result support fuel dilution.",
  "The sample taken during the rise excludes significant fuel dilution under applicable criteria.", ["gmOilUseAndDilution"]);

export const oilLevelEvidence = {
  "oil-level-loss": {
    ...engineOil, title: "Track the falling engine oil level",
    requirements: ["Record mileage, oil added, and readings taken using the same method in the owner’s manual. A single low reading cannot establish a rate of loss."],
    symptomVariants: ["oil level keeps dropping", "engine oil level is falling", "keeps needing oil between changes", "keeps burning oil", "using oil between changes"],
    hypotheses: [external, consumption],
    checks: [technicianCheck("distinguish-external-loss-from-consumption",
      "Have the shop trace any external leak first. If it finds none, compare documented oil use over distance with the specification for this engine and its operating conditions.",
      "Use the specified dipstick or electronic level check. If the level is below the safe range, follow the manual before driving.", safety, [external, consumption])],
    verifiedFinding: "A localized leak or an applicable consumption test supports a loss mechanism. Identifying the worn component requires further evidence.",
  },
  "oil-leak-after-service": {
    ...engineOil, title: "Trace the engine oil leak after service",
    requirements: ["Note when fresh drops first appeared, what work was done, and whether the engine oil level changed."],
    symptomVariants: ["oil leak after an oil change", "leaking oil after an oil change", "oil leak after service", "oil spots after my oil change", "dripping oil after oil change"],
    hypotheses: [external, spill],
    checks: [technicianCheck("trace-new-oil-after-service",
      "Ask the shop to distinguish spilled oil from a fresh leak by cleaning the affected area and tracing where oil first returns. Check the serviced filter, its seal and the drain plug, then nearby sources.",
      "If oil is pouring out or the pressure warning appears, pull over safely, switch off the engine and arrange assistance. Stay out from under the vehicle.", safety, [external, spill])],
    verifiedFinding: "The origin of fresh oil after cleaning distinguishes an active leak from residue left by service.",
  },
  "oil-overfill": {
    ...engineOil, title: "Verify the high engine oil level",
    requirements: ["Establish whether the level was high immediately after a fill or rose later without adding oil. Use the level-check conditions specified for this engine."],
    symptomVariants: ["oil level above max", "oil level is above full", "overfilled the engine oil", "too much engine oil", "oil level keeps rising", "dipstick reads above full", "dipstick is above max"],
    hypotheses: [fill, dilution],
    checks: [technicianCheck("verify-high-level-and-fill-history",
      "Avoid adding oil. Have the shop verify the reading using the specified level-check method and review the last fill. If the level rose without a top-up, ask it to check the oil for dilution.",
      "If the level is confirmed above the allowed range, contact service before driving. Fill quantities and dipstick markings depend on the engine.", safety, [fill, dilution])],
    verifiedFinding: "A verified fill error or a rising level with confirmed dilution explains the high reading. A high mark alone cannot distinguish them.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
