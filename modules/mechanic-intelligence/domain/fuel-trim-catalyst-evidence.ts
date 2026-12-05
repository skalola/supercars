import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const configuration = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "HYBRID", "PLUG_IN_HYBRID"],
} as const;
const trimConditions = ["affected-bank-and-sensor-layout-confirmed", "applicable-closed-loop-trim-procedure-used", "evidence-matches-idle-event"];
const intakeLeak = verifiedDiagnosticResult("unmetered-intake-air-localized",
  "An intake air path that bypasses the metering strategy is localized and independently linked to the idle fuel correction.",
  [...trimConditions, "intake-leak-path-localized-and-linked-to-trim"]);
const intakePathClear = verifiedDiagnosticResult("applicable-intake-leak-inspection-clear",
  "The relevant intake paths pass the applicable leak check under the recorded idle conditions.",
  [...trimConditions, "relevant-intake-paths-checked", "intake-leak-check-clear"]);
const exhaustLeak = verifiedDiagnosticResult("upstream-exhaust-air-ingress-linked-to-lean-signal",
  "A localized exhaust leak ahead of the relevant mixture sensor is verified to influence the lean indication.",
  [...trimConditions, "exhaust-leak-localized-upstream-of-affected-sensor", "air-ingress-linked-to-lean-signal"]);
const upstreamExhaustClear = verifiedDiagnosticResult("affected-upstream-exhaust-path-verified-clear",
  "The relevant exhaust path ahead of the affected mixture sensor passes its applicable leak check.",
  [...trimConditions, "upstream-exhaust-path-checked", "upstream-exhaust-leak-check-clear"]);

const monitorConditions = ["same-bank-and-catalyst-configuration-confirmed", "applicable-calibration-and-monitor-procedure-confirmed",
  "new-valid-monitor-result-recorded"];
const catalystFailure = verifiedDiagnosticResult("catalyst-fails-valid-monitor-with-inputs-verified",
  "A new valid catalyst evaluation fails on the affected bank after the relevant engine, exhaust, and sensor checks.",
  [...monitorConditions, "catalyst-result-failed", "misfire-and-fuel-control-contributors-addressed",
    "relevant-exhaust-path-and-sensor-inputs-verified"]);
const catalystPass = verifiedDiagnosticResult("catalyst-passes-new-valid-monitor",
  "A new valid evaluation records a passing result for the affected catalyst.",
  [...monitorConditions, "catalyst-result-passed", "misfire-and-fuel-control-contributors-addressed",
    "relevant-exhaust-path-and-sensor-inputs-verified"]);
const inputContribution = verifiedDiagnosticResult("monitor-passes-after-isolated-input-fault-correction",
  "The same-bank monitor passes after correction of a documented engine, exhaust, or sensor input fault.",
  [...monitorConditions, "catalyst-result-passed", "input-fault-verified-and-corrected",
    "input-correction-isolated-from-catalyst-changes"]);

export const fuelTrimCatalystEvidence = {
  "lean-at-idle": {
    ...configuration,
    title: "Lean fuel correction at idle",
    competencyIds: ["mixture-and-gas-exchange", "engine-control-feedback", "engine-support-systems"],
    requirements: ["Confirm closed-loop fuel control and identify the reported idle condition and affected bank or banks."],
    symptomVariants: ["P0171 with rough idle", "trims high at idle and improve at higher RPM", "P0171 and P0174 at idle"],
    relatedSystems: ["fuel-delivery", "engine-combustion", "exhaust-emissions"],
    contextObservations: [{
      ...verifiedDiagnosticResult("idle-fuel-correction-eases-at-higher-speed",
        "The affected bank's fuel correction decreases away from idle under a qualified comparison.",
        [...trimConditions, "same-bank-trim-metric-compared", "matched-temperature-and-comparison-state"]),
      sources: ["fordIdleTrim"],
    }],
    hypotheses: [
      { id: "unmetered-intake-air-at-idle", description: "An intake air leak may increase fuel correction at idle.",
        supports: [intakeLeak], contradicts: [intakePathClear], sources: ["fordIdleTrim", "subaruLeanDiagnosis"] },
      { id: "upstream-exhaust-leak-influences-feedback", description: "Air entering the exhaust ahead of the mixture sensor may bias feedback.",
        supports: [exhaustLeak], contradicts: [upstreamExhaustClear], sources: ["subaruLeanDiagnosis"] },
    ],
    checks: [{
      id: "review-matched-idle-trim-and-leak-findings", actor: "TECHNICIAN_TEST",
      action: "Compare the saved fuel corrections by bank and operating state, then review independent intake and exhaust leak findings.",
      prerequisite: "Use the same supported trim metric and applicable conditions. Keep fuel delivery and sensor plausibility in scope when leak findings are inconclusive.",
      safety: "Use existing scan data. Leave testing around fuel, hot exhaust and moving engine parts to qualified service.",
      distinguishes: ["unmetered-intake-air-at-idle", "upstream-exhaust-leak-influences-feedback"],
      sources: ["fordIdleTrim", "subaruLeanDiagnosis"],
    }],
    verifiedFinding: "A qualified localized finding connects the observed fuel correction to an intake or exhaust path.",
    escalation: "A flashing engine warning, visible fuel leak, or exhaust entering the cabin takes precedence.",
  },
  "catalyst-efficiency-code": {
    ...configuration,
    title: "Catalyst efficiency monitor fault",
    competencyIds: ["emissions-reaction-and-containment", "engine-control-feedback"],
    requirements: ["Identify the exact DTC, affected bank, and catalyst-monitor configuration. Separate readiness from the monitor result."],
    symptomVariants: ["P0420 after clearing codes", "P0430 and a misfire", "catalyst monitor not ready"],
    relatedSystems: ["engine-combustion", "fuel-delivery"],
    contextObservations: [{
      id: "catalyst-monitor-not-ready", kind: "TEST_RESULT",
      description: "The scan reports the catalyst monitor as incomplete.",
      sources: ["epaMonitorReadiness"],
    }],
    hypotheses: [
      { id: "catalyst-efficiency-fault-on-affected-bank", description: "The catalyst may be underperforming on the monitored bank.",
        supports: [catalystFailure], contradicts: [catalystPass], sources: ["subaruCatalystDiagnosis"] },
      { id: "engine-exhaust-or-sensor-influence", description: "A verified engine, exhaust, or sensor input fault may have influenced the result.",
        supports: [inputContribution], contradicts: [catalystFailure], sources: ["subaruCatalystDiagnosis", "toyotaCatalystLeak"] },
    ],
    checks: [{
      id: "review-catalyst-monitor-result-and-inputs", actor: "TECHNICIAN_TEST",
      action: "Review the affected bank's completed monitor result and the qualifying engine, exhaust, and sensor findings.",
      prerequisite: "Identify the calibration and monitor type. Verify a new result rather than inferring one from clearing codes, readiness alone, or an older stored code.",
      safety: "Use saved results and the applicable service documentation. A live safety warning takes precedence.",
      distinguishes: ["catalyst-efficiency-fault-on-affected-bank", "engine-exhaust-or-sensor-influence"],
      sources: ["subaruCatalystDiagnosis", "toyotaCatalystLeak", "epaMonitorReadiness"],
    }],
    verifiedFinding: "Matched completed-monitor evidence supports catalyst investigation or an input contribution.",
    escalation: "An active flashing engine warning or exhaust entering the cabin takes precedence.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
