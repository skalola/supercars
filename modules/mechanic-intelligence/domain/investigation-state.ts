import { readBatteryMeasurements, readBatteryTestContext } from "./battery-measurement-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { readDiagnosticCodeTokens } from "./diagnostic-code-reference";
import { readHeavyDutyScanFields } from "./heavy-duty-scan-fields";
import { readVentMeasurements, readVentTestContext } from "./hvac-measurement-guidance";
import { measurementRevision } from "./measurement-report";
import { readScanCorrections } from "./scan-module-context";
import { normalizeDiagnosticWording } from "./diagnostic-wording";
import { readStartingCheckResults } from "./starting-check-progression";
import type { PendingVehicleCheck } from "./vehicle-check-follow-up";
import { isModuleScopedCode, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";

export const INVESTIGATION_REPORT_LIMIT = 12;

type BatteryMeasurement = ReturnType<typeof readBatteryMeasurements>[number];
type VentMeasurement = ReturnType<typeof readVentMeasurements>[number];

export function recordInvestigationReport(text: string, ordinal: number, reportedCheck?: PendingVehicleCheck, clarified?: string, submitted?: string) {
  const revision = measurementRevision(text);
  const battery = readBatteryMeasurements(text);
  const vents = readVentMeasurements(text);
  return {
    ordinal, text, submitted, reportedCheck, ...(clarified ? { clarified } : {}),
    reportedRepairs: text.split(/\.(?=\s|$)|[!?;\n]/)
      .map((part) => part.trim())
      .filter((part) => /\b(?:I|we|the shop|my mechanic) (?:recently |already |just )?(?:replaced|repaired|installed|serviced)\b/i.test(part)),
    battery, vents, startingChecks: readStartingCheckResults(normalizeDiagnosticWording(text)),
    setup: { battery: readBatteryTestContext(text), vents: readVentTestContext(text) },
    measurementRevision: revision && {
      mode: revision.mode,
      battery: readBatteryMeasurements(revision.text),
      vents: readVentMeasurements(revision.text),
    },
    obd: readDiagnosticCodeTokens(text),
    scanCorrections: readScanCorrections(text).map(({ base }) => base).filter(isModuleScopedCode),
    heavyDuty: readHeavyDutyScanFields(text).filter(({ value }) => Number.isSafeInteger(value)),
  };
}

type Report = ReturnType<typeof recordInvestigationReport>;

function latestScanCorrectionOrdinals(reports: readonly Report[]) {
  const byCode = new Map<string, number>();
  for (const { scanCorrections, ordinal } of reports) {
    for (const base of scanCorrections) byCode.set(base, ordinal);
  }
  return new Set(byCode.values());
}

export function appendInvestigationReport(before: readonly Report[], latest: Report, pendingCheck?: PendingVehicleCheck) {
  const reports = [...before, latest];
  if (reports.length <= INVESTIGATION_REPORT_LIMIT) return reports;
  const corrections = latestScanCorrectionOrdinals(reports);
  const older = reports.slice(1, -1);
  const required = older.filter(({ ordinal }) => corrections.has(ordinal)).slice(-(INVESTIGATION_REPORT_LIMIT - 2));
  const reservedForTests = Math.min(4, INVESTIGATION_REPORT_LIMIT - 2 - required.length);
  if (pendingCheck && reservedForTests > 0) {
    required.push(...older.filter(report => report.reportedCheck === pendingCheck && !corrections.has(report.ordinal)).slice(-reservedForTests));
  }
  const keep = new Set(required.map(report => report.ordinal));
  const slots = INVESTIGATION_REPORT_LIMIT - 2 - required.length;
  const recent = slots > 0 ? older.filter(({ ordinal }) => !keep.has(ordinal)).slice(-slots) : [];
  return [reports[0], ...[...required, ...recent].sort((left, right) => left.ordinal - right.ordinal), latest];
}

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
  const corrections = latestScanCorrectionOrdinals(reports);
  return reports.filter(({ battery, vents, startingChecks, setup, ordinal, reportedCheck }, index) => index === 0 || index >= reports.length - 4 || corrections.has(ordinal)
    || (pendingCheck === "BATTERY_TESTS" && (startingChecks.length > 0 || battery.length > 0 || setup.battery.location === "BATTERY_POSTS" || setup.battery.phases.length > 0))
    || (pendingCheck !== undefined && reportedCheck === pendingCheck)
    || (pendingCheck === "VENT_TEMPERATURES" && (vents.length > 0 || setup.vents.sameRun || setup.vents.sameSettings || setup.vents.matchingOutlets || setup.vents.mismatch)));
}
