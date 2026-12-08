import type { DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";

// Applicability and repair scope from NTB12-103I, pp. 1–2.
// Keeping applicability separate from the dialogue lets both agents use the same decision.
export type CvtRepair = "controller" | "valve body" | "assembly";
export type ConfigurationVehicle = DiagnosticVehicleIdentity & { variant?: string | null };
export type CalibrationStep = "transfer" | "hardware" | "gravity" | "clutch" | "select";
export const calibrationSteps: Record<CalibrationStep, string> = {
  transfer: "transfer the original controller’s saved CVT calibration data",
  hardware: "write the calibration data matched to the newly fitted hardware",
  gravity: "complete G-sensor learning",
  clutch: "complete clutch-point learning",
  select: "complete select learning",
};
type Application = { model: string; chassis: string; first: number; last: number; excludesHybrid?: boolean };
const applications: readonly Application[] = [
  { model: "altima-sedan", chassis: "L33", first: 2013, last: 2018 }, { model: "altima-sedan", chassis: "L34", first: 2019, last: 2020 },
  { model: "juke", chassis: "F15", first: 2015, last: 2017 }, { model: "maxima", chassis: "A36", first: 2016, last: 2023 },
  { model: "murano", chassis: "Z52", first: 2015, last: 2023, excludesHybrid: true },
  { model: "nv200", chassis: "M20", first: 2015, last: 2021 }, { model: "nv200-taxi", chassis: "M30", first: 2014, last: 2017 },
  { model: "nv200-taxi", chassis: "M30", first: 2019, last: 2019 },
  { model: "pathfinder", chassis: "R52", first: 2013, last: 2020, excludesHybrid: true },
  { model: "quest", chassis: "E52", first: 2015, last: 2017 }, { model: "rogue", chassis: "T32", first: 2014, last: 2020, excludesHybrid: true },
  { model: "rogue-sport", chassis: "J11", first: 2017, last: 2022 }, { model: "sentra-turbo", chassis: "B17", first: 2017, last: 2019 },
];

export function nissanCvtApplication(vehicle: ConfigurationVehicle, cvt: boolean, hybrid?: boolean, chassis?: string) {
  let model = vehicle.modelSlug?.replace(/-hybrid$/, "");
  const variant = (vehicle.variant ?? "").toLowerCase();
  for (const [base, suffix] of [["altima", "sedan"], ["nv200", "taxi"], ["sentra", "turbo"], ["rogue", "sport"], ["rogue", "select"]]) {
    if (model === base && variant.split(/[ -]+/).includes(suffix)) model = base + "-" + suffix;
  }
  const app = applications.find(a => a.model === model && vehicle.year && vehicle.year >= a.first && vehicle.year <= a.last);
  if (vehicle.makeSlug !== "nissan" || !app || (chassis && chassis !== app.chassis)) return "outside";
  if (vehicle.modelSlug?.endsWith("-hybrid") || hybrid === true || /\bhybrid\b/i.test(variant.replace(/non[- ]hybrid/g, ""))) return "outside";
  if (!cvt) return "transmission";
  if (app.excludesHybrid && hybrid === undefined && !/\bnon[- ]hybrid\b/.test(variant)) return "powertrain";
  return app;
}

export function nissanCvtSteps(repair: CvtRepair, model: string): CalibrationStep[] {
  if (repair === "assembly") return ["hardware", "select"];
  if (repair === "valve body") return ["hardware", "clutch", "select"];
  return model === "juke" ? ["transfer", "clutch", "select"] : ["transfer", "gravity", "clutch", "select"];
}
