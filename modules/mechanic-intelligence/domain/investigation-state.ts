import { readBatteryMeasurements, readBatteryTestContext } from "./battery-measurement-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { readDiagnosticCodeTokens } from "./diagnostic-code-reference";
import { readHeavyDutyScanFields } from "./heavy-duty-scan-fields";
import { readVentMeasurements, readVentTestContext } from "./hvac-measurement-guidance";
import { measurementRevision } from "./measurement-report";
import type { PendingVehicleCheck } from "./vehicle-check-follow-up";
import type { DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";

export const INVESTIGATION_REPORT_LIMIT = 12;

type BatteryMeasurement = ReturnType<typeof readBatteryMeasurements>[number];
type VentMeasurement = ReturnType<typeof readVentMeasurements>[number];

export function recordInvestigationReport(text: string, ordinal: number, reportedCheck?: PendingVehicleCheck) {
  const revision = measurementRevision(text);
  const battery = readBatteryMeasurements(text);
  const vents = readVentMeasurements(text);
  return {
    ordinal, text, reportedCheck,
    reportedRepairs: text.split(/\.(?=\s|$)|[!?;\n]/)
      .map((part) => part.trim())
      .filter((part) => /\b(?:I|we|the shop|my mechanic) (?:recently |already |just )?(?:replaced|repaired|installed|serviced)\b/i.test(part)),
    battery, vents,
    setup: { battery: readBatteryTestContext(text), vents: readVentTestContext(text) },
    measurementRevision: revision && {
      mode: revision.mode,
      battery: readBatteryMeasurements(revision.text),
      vents: readVentMeasurements(revision.text),
    },
    obd: readDiagnosticCodeTokens(text),
    heavyDuty: readHeavyDutyScanFields(text).filter(({ value }) => Number.isSafeInteger(value)),
  };
}

type Report = ReturnType<typeof recordInvestigationReport>;

export type InvestigationState = {
  version: 1;
  vehicle: DiagnosticVehicleIdentity;
  reports: readonly Report[];
  activeBattery: readonly (BatteryMeasurement & { reportOrdinal: number })[];
  activeVents: readonly (VentMeasurement & { reportOrdinal: number })[];
  safety: ConsumerGuidance["urgency"];
  outstandingQuestion: string | undefined;
  evidenceLinks: readonly string[];
};

export function buildInvestigationState(reports: readonly Report[], vehicle: DiagnosticVehicleIdentity, guidance: ConsumerGuidance): InvestigationState {
  const batteryRevision = reports.findLast(({ measurementRevision }) => measurementRevision?.battery.length)?.ordinal ?? 0;
  const ventRevision = reports.findLast(({ measurementRevision }) => measurementRevision?.vents.length)?.ordinal ?? 0;
  return {
    version: 1,
    vehicle: { ...vehicle },
    reports,
    activeBattery: reports.filter(({ ordinal }) => ordinal >= batteryRevision)
      .flatMap(({ ordinal, battery, measurementRevision }) => (ordinal === batteryRevision ? measurementRevision?.battery ?? battery : battery)
        .map((reading) => ({ ...reading, reportOrdinal: ordinal }))),
    activeVents: reports.filter(({ ordinal }) => ordinal >= ventRevision)
      .flatMap(({ ordinal, vents, measurementRevision }) => (ordinal === ventRevision ? measurementRevision?.vents ?? vents : vents)
        .map((reading) => ({ ...reading, reportOrdinal: ordinal }))),
    safety: guidance.urgency,
    outstandingQuestion: guidance.question,
    evidenceLinks: [...new Set([...guidance.sources, ...(guidance.vehicleReferences ?? []).filter(({ missingDetails }) => !missingDetails.length)].map(({ href }) => href))],
  };
}

export function scopeInvestigationReports(reports: readonly Report[], pendingCheck: PendingVehicleCheck | undefined) {
  return reports.filter(({ battery, vents, setup }, index) => index === 0 || index >= reports.length - 4
    || (pendingCheck === "BATTERY_TESTS" && (battery.length > 0 || setup.battery.location === "BATTERY_POSTS" || setup.battery.phases.length > 0))
    || (pendingCheck === "VENT_TEMPERATURES" && (vents.length > 0 || setup.vents.sameRun || setup.vents.sameSettings || setup.vents.matchingOutlets || setup.vents.mismatch)));
}
