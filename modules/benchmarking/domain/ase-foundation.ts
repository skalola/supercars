import sections from "./ase-task-map.json";
import { getAutomotiveCompetency } from "@/modules/mechanic-intelligence/domain/automotive-competencies";
import { getEngineeringAssertion } from "@/modules/mechanic-intelligence/domain/engineering-assertions";
import { getMechanic100Family, getMechanic100FamilySources } from "@/modules/mechanic-intelligence/domain/mechanic-100";

export const aseGuide = {
  edition: "2026",
  url: "https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf",
  sha256: "3a5a4f364498d681bbf320ed9227dea5c3bb05ae1f3eab3fba6db4f624f34b25",
};

// A candidate supports a part of this specific task. Other numbering in the
// same category does not inherit that evidence. Model-specific scope travels with it.
const taskEvidence: Record<string, string> = {
  "A4.D.3": "repeated-tire-pressure-loss",
  "A4.D.9": "rim-runout-indicator-direction",
  "A4.D.10": "tire-pressure-warning-with-normal-pressure",
  "A6.A.1": "intermittent-power-loss",
  "A6.A.7": "lighting-circuit-failure",
  "A6.A.10": "fuse-repeatedly-opens",
  "A6.A.11": "intermittent-power-loss",
  "A2.A.25": "transmission-module-replacement-configuration",
  "A2.A.24": "transmission-output-control-independent-feedback",
  "A2.A.23": "matched-shift-feel-command-and-response",
  "A2.A.22": "engine-torque-versus-shift-response",
  "A2.A.20": "controller-reachability-and-shared-network-paths",
  "A2.A.21": "transmission-controller-loaded-power-and-ground",
  "A2.A.10": "transmission-external-fluid-leak-origin",
  "A2.A.15": "transmission-engine-off-hydraulic-reserve",
  "A2.A.11": "clutch-apply-pressure-at-shift-point",
  "A2.A.5": "shift-request-command-and-loaded-control-path",
  "A2.A.19": "shift-request-command-and-loaded-control-path",
  "A2.A.6": "transmission-monitor-entry-and-result",
  "A2.A.7": "transmission-monitor-entry-and-result",
  "A2.A.16": "transmission-input-output-speed-ratio",
  "A2.A.2": "delayed-gear-engagement",
  "A5.A.4": "brake-master-cylinder-rear-leak-path",
  "A7.A.3": "condenser-air-stream-temperature-change",
  "A7.B.9": "condenser-air-stream-temperature-change",
  "A4.D.6": "rim-runout-indicator-direction",
  "A1.C.6": "block-plug-passage-and-design",
  "A1.C.5": "piston-cooling-oil-path",
  "A1.C.4": "engine-fastener-joint-specific-reuse",
  "A1.C.3": "block-deck-flatness-path-and-temperature",
  "A1.C.2": "short-block-teardown-location-record",
  "A1.C.1": "replacement-engine-fill-and-prime",
  "A1.B.1": "head-gasket-as-found-leak-location",
  "A1.B.20": "fuel-pump-drive-stroke",
  "A1.B.19": "gallery-plug-leak-origin",
  "A1.B.18": "block-thread-insert-eligibility",
  "A1.B.17": "variable-lift-rocker-coupling",
  "A1.B.15": "head-joint-friction-and-clamp-load",
  "A1.B.13": "camshaft-support-common-axis",
  "A1.B.11": "chain-tensioner-extension-at-inspection-position",
  "A1.B.3": "valve-seat-width-and-matching-valve",
  "A1.B.2": "head-deck-gap-and-inspection-span",
  "A1.B.6": "stem-seal-service-and-valve-support",
  "A1.B.5": "split-keeper-seating-and-valve-retention",
  "A1.B.4": "valve-spring-force-at-test-height",
  "A1.B.9": "base-circle-valve-lash", "A1.B.10": "hydraulic-adjuster-bleed-and-seating",
  "A1.B.8": "valve-motion-measurement-location", "A1.B.12": "cam-lobe-height-minus-base-circle",
  "A1.B.16": "variable-cam-phase-command-feedback",
  "A1.B.7": "valve-guide-diametral-clearance", "A1.C.10": "installed-bearing-diametral-clearance",
  "A1.C.19": "flywheel-full-sweep-indication", "A2.A.13": "engine-turbine-speed-difference",
  "A2.A.12": "converter-stator-reaction-and-overrun",
  "A2.A.14": "transmission-line-pressure-command-and-gauge", "A2.A.17": "transmission-line-pressure-command-and-gauge",
  "A2.A.4": "transmission-level-test-temperature", "A2.B.12": "transmission-level-test-temperature",
  "A2.C.19": "clutch-pack-apply-clearance", "A2.C.20": "clutch-pack-apply-clearance",
  "A3.A.9": "flywheel-full-sweep-indication",
  "A1.A.12": "cranking-pressure-and-static-sealing",
  "A1.A.3": "cranks-without-starting", "A1.A.9": "low-cylinder-compression",
  "A1.A.10": "low-cylinder-compression", "A1.B.14": "four-stroke-cam-and-crank-speed",
  "A1.D.1": "low-oil-pressure-warning", "A1.D.2": "oil-leak-after-service",
  "A1.D.9": "slow-warm-up", "A1.D.12": "intermittent-cooling-fan", "A1.E.1": "low-fuel-pressure",
  "A2.A.8": "delayed-gear-engagement", "A2.A.9": "shift-flare", "A2.A.18": "torque-converter-shudder",
  "A2.C.1": "transaxle-mating-interface-alignment", "A3.A.1": "clutch-slip",
  "A3.B.1": "manual-gear-grind", "A3.D.4": "driveshaft-speed-vibration",
  "A3.D.6": "driveline-joint-angle-and-ride-height", "A3.E.9": "differential-noise-on-coast",
  "A3.F.12": "four-wheel-drive-binding", "A4.A.19": "steering-assist-interruption",
  "A4.B.12": "linear-spring-and-damper-force", "A4.C.3": "static-toe-and-camber-orientation",
  "A4.C.8": "steering-wheel-off-center", "A4.D.1": "uneven-tire-wear", "A4.D.4": "speed-related-vibration",
  "A5.A.3": "soft-brake-pedal", "A5.A.20": "hard-brake-pedal", "A5.A.25": "parking-brake-release-failure",
  "A5.C.8": "brake-pedal-pulsation", "A5.D.7": "intermittent-abs-warning",
  "A6.A.3": "resistive-loaded-voltage-drop", "A6.A.9": "overnight-battery-discharge",
  "A6.A.12": "multiple-module-communication-loss", "A6.B.11": "battery-terminal-voltage-drop",
  "A6.C.6": "charging-warning", "A6.D.3": "lighting-circuit-failure", "A6.E.3": "power-window-inoperative",
  "A7.A.2": "both-sides-cooling-poorly", "A7.A.20": "heater-cold-at-idle",
  "A7.B.14": "evaporator-icing", "A7.C.2": "blower-inoperative", "A7.C.16": "vent-mode-will-not-change",
  "A8.A.8": "low-cylinder-compression", "A8.B.1": "misfire-under-load", "A8.C.2": "lean-at-idle",
  "A8.C.14": "boost-below-request", "A8.D3.4": "catalyst-efficiency-code",
  "A8.D4.3": "evap-purge-flow-disagreement", "A8.E.1": "obd-monitor-completion",
};

// Retain the existing diagnostic-family candidate alongside its measurement evidence.
const supportingAssertions: Record<string, readonly string[]> = {
  "A4.D.9": ["speed-related-vibration"],
  "A2.A.24": ["transmission-line-pressure-command-and-gauge"],
  "A2.A.23": ["transmission-line-pressure-command-and-gauge", "clutch-apply-pressure-at-shift-point"],
  "A2.A.22": ["shift-flare", "misfire-under-load"],
  "A2.A.10": ["transmission-fluid-sample-condition"],
  "A2.A.19": ["resistive-loaded-voltage-drop"],
  "A2.A.16": ["ideal-gear-speed-ratio"],
  "A3.D.6": ["coplanar-shaft-operating-angle"],
  "A3.F.12": ["rolling-distance-and-wheel-revolutions"],
  "A1.C.6": ["block-plug-extraction-and-bore-inspection", "block-plug-sealer-applicability", "block-plug-bore-fit", "block-cup-plug-driver-contact", "pressed-gallery-plug-seating-datum", "gallery-plug-repair-debris-control", "threaded-gallery-plug-projection-clearance", "water-jacket-plug-seal-verification", "block-cup-plug-repair-location", "gallery-plug-leak-origin", "replacement-engine-fill-and-prime"],
  "A1.C.5": ["piston-nozzle-local-restriction", "piston-nozzle-skirt-contact", "piston-nozzle-spray-target", "piston-nozzle-passage-test-scope", "piston-nozzle-retention-and-pressure-loss", "piston-cooling-gallery-pressure-and-outlet-flow", "ea888-piston-jet-command-and-feedback"],
  "A1.C.4": ["dd-main-cap-bolt-length-inspection", "dd-rod-cap-new-bolts", "vk56-rod-bolt-revision-and-pair", "arp-rod-bolt-unloaded-permanent-elongation", "arp-fastener-condition-and-history", "head-bolt-yield-and-reuse-policy", "head-bolt-diameter-at-inspection-points"],
  "A1.C.3": ["block-deck-erosion-sealing-land", "block-deck-machining-history-and-allowance", "block-liner-deck-leak-evidence", "block-porosity-and-shared-fluid-boundaries", "block-wall-external-leak-origin", "gallery-plug-leak-origin"],
  "A1.C.2": ["connecting-rod-cap-pair-and-orientation", "rod-big-end-size-code-and-cylinder-identity", "fracture-face-registration", "main-cap-machined-saddle-and-direction", "bearing-shell-as-found-half-and-journal", "bearing-shell-oil-feed-registration", "piston-cylinder-and-reference-direction", "installed-bearing-diametral-clearance"],
  "A1.C.1": ["distributor-drive-pump-priming", "external-preluber-and-gallery-response", "start-inhibited-engine-oil-priming", "prestart-priming-evidence", "replacement-engine-oil-circuit-carryover", "engine-transmission-mating-alignment"],
  "A1.B.1": ["head-gasket-combustion-track-endpoints", "head-gasket-combustion-to-coolant-track", "head-gasket-fluid-trace-limit", "head-bolt-release-and-casting-distortion", "head-teardown-valvetrain-position-record", "head-deck-cleaning-and-passage-protection", "head-deck-abrasive-material-loss", "head-deck-gap-and-inspection-span", "camshaft-cap-and-housing-serviceability"],
  "A1.B.20": ["pump-follower-contact-path", "pump-follower-normal-surface", "vacuum-pump-cam-coupling", "rotary-vacuum-pump-lubrication-and-drive-load", "separate-cam-driven-coolant-pump-belt", "coolant-pump-drive-to-impeller", "cam-lobe-height-minus-base-circle"],
  "A1.B.19": ["head-cup-plug-bore-sealing-land", "rocker-shaft-end-plug-internal-loss", "gallery-closure-and-metered-head-feed", "head-feed-localization-by-port", "block-cup-plug-repair-location", "dd15-exhaust-side-water-jacket-plug", "head-coolant-jacket-leak-localization"],
  "A1.B.18": ["metric-thread-diameter-and-pitch", "head-fastener-obstructed-entry", "thread-cleaning-and-material-loss", "2az-fe-thread-repair-hole-location", "head-bolt-diameter-at-inspection-points", "head-bolt-bottoming-and-blind-hole-fluid"],
  "A1.B.17": ["variable-lift-operating-conditions", "rocker-oil-switch-evidence", "eccentric-shaft-variable-lift", "sliding-cam-profile-and-duration", "electrohydraulic-intake-lift-transmission", "variable-cam-phase-command-feedback", "valve-motion-measurement-location"],
  "A1.B.15": ["head-joint-sealed-passages", "head-joint-staged-tightening", "head-bolt-yield-and-reuse-policy", "head-bolt-diameter-at-inspection-points", "head-bolt-bottoming-and-blind-hole-fluid", "head-gasket-bank-and-orientation", "head-gasket-coolant-metering", "head-gasket-coating-and-sealant", "head-gasket-finish-and-contact"],
  "A1.B.13": ["camshaft-cap-and-housing-serviceability", "camshaft-cap-position-and-clamping", "camshaft-journal-runout-on-supports", "camshaft-journal-local-clearance", "camshaft-thrust-travel"],
  "A1.B.11": ["timing-chain-guide-integrity", "cam-drive-gear-mesh-backlash", "chain-wear-measurement-method-and-tool", "cam-sprocket-working-face-condition", "timing-belt-edge-wear-and-tracking", "timing-belt-tooth-loss-and-mesh", "timing-belt-oil-exposure-by-design"],
  "A1.B.3": ["valve-face-contact-band-location", "valve-seat-interference-and-witness-mark", "valve-seat-runout-relative-to-guide", "valve-seat-contact-and-sealing-verification"],
  "A1.B.2": ["head-gasket-finish-and-contact", "surface-profile-roughness-parameter", "head-deck-erosion-and-machining-allowance", "head-coolant-jacket-leak-localization"],
  "A1.B.6": ["valve-stem-oil-metering-and-seal-design", "seal-lip-and-guide-oil-entry", "valve-guide-diametral-clearance", "startup-oil-smoke-source-ambiguity"],
  "A1.B.5": ["retainer-cone-and-keeper-contact", "valve-stem-groove-condition", "keeper-retainer-taper-and-stem-fit"],
  "A1.B.4": ["valve-spring-open-height-and-bind-margin"],
  "A1.B.9": ["hydraulic-plunger-preload-from-zero-lash", "tight-lash-and-valve-seating"],
  "A1.B.14": ["intake-centerline-crank-reference", "cam-crank-correlation"],
  "A1.A.9": ["matched-cranking-compression-readings", "relative-cranking-compression-balance"],
  "A1.A.10": ["cylinder-leakage-escape-path"],
  "A8.A.8": ["relative-cranking-compression-balance", "matched-cranking-compression-readings"],
};

function resolveEvidence(id: string) {
  const assertion = getEngineeringAssertion(id);
  if (assertion) return { id, scope: assertion.applicability, assumptions: assertion.assumptions, sources: [assertion.source.url] };
  const entry = getMechanic100Family(id);
  if (entry?.status !== "SOURCE_BACKED") throw new Error(`Unknown ASE task evidence: ${id}`);
  return { id, review: entry.technicalReview, architectures: entry.family.architectures,
    requirements: entry.family.requirements, sources: getMechanic100FamilySources(entry.family).map(source => source.href) };
}

export function aseTaskCoverage() {
  const topics = sections.map(section => {
    const tasks = section.groups.flatMap(({ concept, skills }) => {
      const competency = getAutomotiveCompetency(concept);
      if (!competency || !section.id.startsWith(`${competency.domain}.${competency.section}`)) {
        throw new Error(`Invalid competency ${concept} for ${section.id}`);
      }
      return skills.map(skill => ({ skill, concept }));
    }).map((task, index) => {
      const id = `${section.id}.${index + 1}`;
      const candidate = taskEvidence[id];
      return { id, ...task, evidenceStatus: candidate ? "PARTIAL_CANDIDATE" : "NEEDS_SOURCE_MAPPING",
        evidence: candidate ? resolveEvidence(candidate) : null,
        ...(supportingAssertions[id] && { supportingEvidence: supportingAssertions[id].map(resolveEvidence) }) };
    });
    return { section: section.id, scoredItems: section.scored, source: `${aseGuide.url}#page=${section.page}`, tasks };
  });
  const ids = new Set(topics.flatMap(topic => topic.tasks.map(task => task.id)));
  if (Object.keys(taskEvidence).some(id => !ids.has(id))) throw new Error("Evidence points to an unknown ASE task");
  const rankedGaps = topics.map(topic => {
    const subject = topic.section.split(".")[0];
    const examLength = topics.filter(other => other.section.startsWith(subject + "."))
      .reduce((total, other) => total + other.scoredItems, 0);
    return { section: topic.section, fractionOfSubject: topic.scoredItems / examLength,
      tasksToSource: topic.tasks.filter(task => !task.evidence).length,
      partialCandidates: topic.tasks.filter(task => task.evidence).length };
  }).sort((a, b) => b.fractionOfSubject - a.fractionOfSubject || b.tasksToSource - a.tasksToSource);
  return { guide: aseGuide, rankedGaps, taskCount: ids.size, tasksWithCandidates: Object.keys(taskEvidence).length, topics };
}
