import decisions from "./ase-sourcing-decisions.json";
import { aseTaskCoverage } from "./ase-foundation";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";

// Acquisition briefs describe the evidence to look for. Inclusion here confers no use rights.
const sourceBriefs: Record<string, string> = {
  "loaded-electrical-circuits": "Find commercially reusable instruction on meter setup, loads, grounds, voltage drop and current paths. Record the conditions under which each measurement distinguishes faults.",
  "command-and-feedback": "Find control-system examples that distinguish the requested output, measured feedback and independent evidence of physical response.",
  "dimensional-measurement": "Find metrology references for datum selection, indicator sweeps, axial versus radial readings, uncertainty and tolerance comparison. Obtain service limits for each configuration separately.",
  "fluid-pressure-and-flow": "Find relationships between supply, flow, restriction, bypass and measurement port under a stated load and temperature.",
  "heat-transfer": "Find thermal balance, phase change, heat exchanger and airflow sources with test conditions and a measurable expected response.",
  "sealing-and-leak-paths": "Find methods to identify the fluid boundary, trace the first leak and distinguish internal bypass from an external leak.",
  "torque-transfer": "Find diagrams and worked examples for friction, gear ratios, holding elements, slip and one-way couplings under load.",
  "geometry-and-motion": "Find kinematic references linking installed geometry, alignment, articulation and travel to observed motion.",
  "force-and-compliance": "Find load, displacement, spring, preload and damping relationships with a defined support and loading condition.",
  "joint-clamping-and-retention": "Find joint-load and fastener inspection principles. Obtain authorized replacement rules, tightening sequences and limits for the specific hardware.",
  "assembly-and-indexing": "Find sources on matched parts, orientation, assembly interfaces and how to verify engagement before loading a joint.",
  "vibration-and-load": "Find methods relating rotational speed, frequency, load and repeatable changes in noise or vibration to competing sources.",
  "mechanical-timing": "Find phase and speed relationships and measurement references. Obtain application-specific timing marks and service procedures separately.",
  "fluid-selection-and-condition": "Find physical effects of contamination, viscosity, level and trapped gas. Match service fluid approvals and quantities to the actual unit.",
  "combustion-and-mixture": "Find evidence connecting spark, mixture, sealing and cylinder contribution to observed combustion across operating loads.",
  "networks-and-configuration": "Find communication and initialization principles. Obtain applicable topology, network states and module setup references for the vehicle.",
  "stored-energy-and-isolation": "Find authorized precautions for the installed system, including restraint energy, pressurized circuits and electrified equipment.",
  "configuration-and-service-data": "Find authoritative configuration identifiers and revision applicability for service specifications, tools, materials and procedures.",
  "diagnostic-test-conditions": "Find methods for reproducing a complaint, setting up comparable tests and selecting observations that discriminate between causes.",
};

export function aseSourcingPlan() {
  const coverage = aseTaskCoverage();
  const assignments: Record<string, { system: string; principles: string[]; decision: string }> = decisions;
  const systemIds = new Set(VEHICLE_SYSTEM_KNOWLEDGE.map(system => system.id));
  const weights = new Map(coverage.rankedGaps.map(section => [section.section, section.fractionOfSubject]));
  const tasks = coverage.topics.flatMap(section => section.tasks.map(task => {
    const assignment = assignments[task.id];
    if (!assignment || !systemIds.has(assignment.system) || !assignment.decision.trim()
      || !assignment.principles.length || new Set(assignment.principles).size !== assignment.principles.length
      || assignment.principles.some(id => !Object.hasOwn(sourceBriefs, id))) {
      throw new Error(`Invalid sourcing assignment for ${task.id}`);
    }
    return { id: task.id, skill: task.skill, concept: task.concept, ...assignment,
      evidenceStatus: task.evidenceStatus, candidateId: task.evidence?.id ?? null,
      sectionShareOfSubject: weights.get(section.section)! };
  }));
  if (tasks.length !== Object.keys(assignments).length) throw new Error("Sourcing assignments include obsolete task IDs");

  const batches = Object.entries(sourceBriefs).map(([principle, sourceBrief]) => {
    const linked = tasks.filter(task => task.principles.includes(principle));
    const primary = linked.filter(task => task.principles[0] === principle);
    const gaps = primary.filter(task => !task.candidateId);
    return { principle, sourceBrief, primaryTasks: primary.length, unmappedPrimaryTasks: gaps.length,
      partialPrimaryTasks: primary.length - gaps.length, supportingTasks: linked.length - primary.length,
      subjectsWithPrimaryGaps: [...new Set(gaps.map(task => task.id.split(".")[0]))].sort() };
  }).sort((a, b) => {
    // Electrical is the agreed first import. Rank subsequent acquisition briefs by unmet demand.
    const pilot = "loaded-electrical-circuits";
    return Number(b.principle === pilot) - Number(a.principle === pilot)
      || b.unmappedPrimaryTasks - a.unmappedPrimaryTasks
      || b.subjectsWithPrimaryGaps.length - a.subjectsWithPrimaryGaps.length || a.principle.localeCompare(b.principle);
  }).map((batch, i) => ({ batchPriority: i + 1, ...batch }));

  const ranks = new Map(batches.map(batch => [batch.principle, batch.batchPriority]));
  const ordered = tasks.map(task => ({ ...task, batchPriority: ranks.get(task.principles[0])! }))
    .sort((a, b) => a.batchPriority - b.batchPriority || Number(!!a.candidateId) - Number(!!b.candidateId)
      || b.sectionShareOfSubject - a.sectionShareOfSubject || a.id.localeCompare(b.id, "en", { numeric: true }));
  return { guide: coverage.guide, taskCount: coverage.taskCount, partialCandidates: coverage.tasksWithCandidates,
    unmapped: coverage.taskCount - coverage.tasksWithCandidates, batches,
    tasks: ordered.map((task, i) => ({ sourcingOrder: i + 1, ...task })) };
}
