import { bignumber } from "mathjs";

const federalSource = {
  title: "NHTSA vehicle-in-use inspection standards, 49 CFR Part 570 Subpart A",
  href: "https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol6/xhtml/CFR-2025-title49-vol6-part570.html",
  applicability: "§ 570.3",
} as const;

type Pin = {vehicleId: string; configurationRevision: number};
type Observed<U extends string> = {
  value: number; unit: U; reference: string; independentlyReviewed: boolean;
};
type Length = Observed<"in" | "mm">;
type Force = Observed<"N" | "lbf"> & {axle: "FRONT" | "REAR"; side: "LEFT" | "RIGHT"; captureId: string};
type PartSize = {kind: "ROTOR"; measurement: "MINIMUM_THICKNESS"} | {kind: "DRUM"; measurement: "MAXIMUM_DIAMETER"};
type InstalledPart = {position: string; installedPartId: string};

export type BrakeInspectionRecord = Pin & (
  | {kind: "AXLE_FORCE"; equipment: "ROLLER" | "DRIVE_ON"; inspectedTireInflation: boolean;
      equipmentProcedureVerified: boolean; equalizationCapable: boolean;
      documentedVarianceBasis: "HIGHER_WHEEL_FORCE" | "UNKNOWN"; left: Force; right: Force}
  | {kind: "DISC_OR_DRUM"; part: InstalledPart & {kind: PartSize["kind"]};
      measurement: Length & PartSize & InstalledPart;
      embossing: "PRESENT" | "ABSENT" | "UNCONFIRMED";
      limit?: Length & PartSize & InstalledPart & Pin & {origin: "EMBOSSED" | "MANUFACTURER"}}
  | {kind: "FRICTION_MATERIAL"; part: InstalledPart;
      measurement: Length & InstalledPart & (
        {attachment: "RIVETED"; referenceSurface: "RIVET_HEAD"} |
        {attachment: "BONDED"; referenceSurface: "SHOE_OR_PAD_PLATE"; thinnestPoint: boolean}
      )}
);

export type BrakeInspectionInput = {
  vehicle: Pin & {category: "MOTOR_VEHICLE" | "MOTORCYCLE" | "TRAILER"; inUse: boolean;
    serviceBrake: "HYDRAULIC" | "AIR" | "OTHER"; gvwrLb?: number};
  safety: "IMMEDIATE" | "UNDETERMINED";
  record: BrakeInspectionRecord;
};

const present = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const positive = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;
const samePin = (left: Pin, right: Pin) => present(left.vehicleId) && left.vehicleId === right.vehicleId &&
  Number.isSafeInteger(left.configurationRevision) && left.configurationRevision > 0 &&
  left.configurationRevision === right.configurationRevision;
const samePart = (left: InstalledPart, right: InstalledPart) => present(left.position) && present(left.installedPartId) &&
  left.position === right.position && left.installedPartId === right.installedPartId;
const reviewed = (reading: Observed<string>) => reading.independentlyReviewed === true && present(reading.reference);
const length = (reading: Length) => reviewed(reading) && Number.isFinite(reading.value) && reading.value >= 0 &&
  (reading.unit === "mm" || reading.unit === "in" && Number.isFinite(reading.value * 25.4));
const millimeters = (reading: Length) => bignumber(reading.value).mul(reading.unit === "in" ? "25.4" : "1");

export function reviewBrakeInspectionEvidence({vehicle, safety, record}: BrakeInspectionInput) {
  if (safety === "IMMEDIATE") return {status: "SAFETY_FIRST" as const};
  if (vehicle.category !== "MOTOR_VEHICLE" || vehicle.inUse !== true || vehicle.serviceBrake !== "HYDRAULIC" ||
      positive(vehicle.gvwrLb) && vehicle.gvwrLb > 10000) {
    return {status: "OUT_OF_SCOPE" as const, source: federalSource};
  }
  const missing = (prerequisites: string[]) => ({status: "MISSING_EVIDENCE" as const, prerequisites, source: federalSource});
  if (!positive(vehicle.gvwrLb)) return missing(["vehicle gross weight rating (GVWR)"]);
  if (!samePin(vehicle, record)) return missing(["inspection record tied to the current vehicle and configuration revision"]);
  const result = (within: boolean, clause: string, comparison: {value: number; limit: number; unit: string},
    evidence: string[], nextEvidence: string[], scope: {axle: "FRONT" | "REAR"; lowerForceSide?: "LEFT" | "RIGHT"} | InstalledPart) => ({
    status: "COMPARED" as const, disposition: within ? "WITHIN_CRITERION" as const : "OUTSIDE_CRITERION" as const,
    source: {...federalSource, clause}, comparison, evidence, nextEvidence, scope,
    scopeOfConclusion: "RECORDED_CRITERION_ONLY" as const,
  });

  if (record.kind === "AXLE_FORCE") {
    const {left, right} = record;
    const prerequisites = [];
    if (record.inspectedTireInflation !== true) prerequisites.push("documented manufacturer-specified tire inflation");
    if (!["ROLLER", "DRIVE_ON"].includes(record.equipment) || record.equalizationCapable !== true ||
        record.equipmentProcedureVerified !== true) prerequisites.push("equalization-capable equipment and verified manufacturer test procedure");
    if (record.documentedVarianceBasis !== "HIGHER_WHEEL_FORCE") prerequisites.push("documented higher-wheel-force variance basis for this analyzer");
    if (![left, right].every(reading => reviewed(reading) && Number.isFinite(reading.value) && reading.value >= 0 &&
        ["N", "lbf"].includes(reading.unit)) || left.unit !== right.unit || !Math.max(left.value, right.value) ||
        !["FRONT", "REAR"].includes(left.axle) || left.axle !== right.axle || left.side !== "LEFT" || right.side !== "RIGHT" ||
        !present(left.captureId) || left.captureId !== right.captureId) {
      prerequisites.push("paired left and right force readings in common units on the same axle and analyzer capture, with nonzero braking force");
    }
    if (prerequisites.length) return missing(prerequisites);
    // The source specifies the criterion and defers test procedure to the equipment manufacturer.
    // This calculation is qualified only for an analyzer with this documented denominator.
    const high = bignumber(Math.max(left.value, right.value));
    const difference = high.minus(Math.min(left.value, right.value)).mul(100);
    const within = difference.lte(high.mul(20));
    const lowerForceSide = left.value === right.value ? undefined : left.value < right.value ? "LEFT" as const : "RIGHT" as const;
    return result(within, "§ 570.5(d)(1)", {value: difference.div(high).toNumber(), limit: 20, unit: "%"},
      [left.reference, right.reference], within
        ? ["If the symptom persists, obtain a technician-observed comparison under the conditions that reproduce it."]
        : ["Have a technician compare delivered hydraulic pressure and friction or mechanical response on the affected axle under matched conditions. Check whether the lower-force wheel also has lower delivered pressure. If the pressure readings match, compare the friction surfaces and mechanical movement at both wheels."],
      {axle: left.axle, lowerForceSide});
  }

  if (record.kind === "DISC_OR_DRUM") {
    const {measurement, limit, part} = record;
    const minimum = part.kind === "ROTOR";
    const operand = minimum ? "MINIMUM_THICKNESS" : "MAXIMUM_DIAMETER";
    if (!["ROTOR", "DRUM"].includes(part.kind) || !samePart(part, measurement) || !length(measurement) ||
        measurement.value === 0 || measurement.kind !== part.kind || measurement.measurement !== operand) {
      return missing(["reviewed minimum rotor thickness or maximum drum diameter for the identified installed part"]);
    }
    if (!limit || !samePin(vehicle, limit) || !samePart(part, limit) || !length(limit) || limit.value === 0 ||
        limit.kind !== measurement.kind || limit.measurement !== operand ||
        !(record.embossing === "PRESENT" && limit.origin === "EMBOSSED" ||
          record.embossing === "ABSENT" && limit.origin === "MANUFACTURER")) {
      return missing(["the applicable marking on this disc or drum, or the manufacturer's limit if confirmed unmarked"]);
    }
    const value = millimeters(measurement), boundary = millimeters(limit);
    return result(minimum ? value.gte(boundary) : value.lte(boundary), "§ 570.5(f)",
      {value: value.toNumber(), limit: boundary.toNumber(), unit: "mm"}, [measurement.reference, limit.reference],
      ["Obtain the technician's friction-material and mechanical-condition findings for the same wheel to distinguish dimension loss from other causes."],
      {position: part.position, installedPartId: part.installedPartId});
  }

  const {measurement, part} = record;
  if (!samePart(part, measurement) || !length(measurement) ||
      !(measurement.attachment === "RIVETED" && measurement.referenceSurface === "RIVET_HEAD" ||
        measurement.attachment === "BONDED" && measurement.referenceSurface === "SHOE_OR_PAD_PLATE" &&
        measurement.thinnestPoint === true)) {
    return missing(["reviewed lining height over the rivet heads, or bonded material measured at its thinnest point above the backing surface"]);
  }
  const value = millimeters(measurement), boundary = bignumber("25.4").div(32);
  return result(value.gte(boundary), "§ 570.5(g)", {value: value.toNumber(), limit: boundary.toNumber(), unit: "mm"},
    [measurement.reference], ["Obtain the technician's separate observations of attachment and cracking, and compare the installed rotor or drum against its applicable limit."],
    {position: part.position, installedPartId: part.installedPartId});
}
