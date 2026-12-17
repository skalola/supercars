import { actuationEvidenceGap } from "./physics/actuation-evidence";
import { directObjectiveEvidenceGap } from "./physics/objective-operands";
import { describeProblem } from "./physics/problem";
import { resolveTransitionRequest } from "./physics/transition-request";
import { operatingEvidenceGap, repairVerification } from "./physics/operating-conditions";
import { drivenNetworkObjectives } from "./physics/driven-network-objectives";
import { diagnosticEvidenceGap } from "./diagnostic-evidence-gap";
import { projectedQuantityDecision } from "./projected-quantity-decision";
import { assessBundledIntervention, assessControlledInterventions } from "./intervention-identifiability";
import { coordinatedQuantityGoals, separateEvidenceClaim, type QuantityObjective } from "./coordinated-quantity-goals";
import { incompatiblePublishedQuantity } from "./physics/verify-published-quantity";
import { units } from "./engineering-units";
import { resolveSiteComparison } from "./site-comparison-objective";
import { recallEngineeringObservation } from "./recall-engineering-observation";
import { resolveCircuitRequest } from "./circuit-request-result";
import { resolveQuantityRequest } from "./engineering-quantity-request";
import { resolveEngineeringRequest, type PhysicsStage } from "./physics/engineering-request";
import { publishedStrategies } from "./physics/strategy-memory";
import type { PhysicalRelationship } from "./physics/relationships";
import type { EngineeringAudience } from "./engineering-tools";

type Context = {
  turns: readonly string[];
  audience: EngineeringAudience;
  stage: PhysicsStage;
  relationships?: PhysicalRelationship[];
  allowMeasurementTools: boolean;
};
const operations = {
  drivenNetwork: (ctx: Context) => ctx.stage === "G" && ctx.allowMeasurementTools ? drivenNetworkObjectives(ctx.turns) : undefined,
  projected: (ctx: Context) => ctx.stage === "G" && ctx.allowMeasurementTools ? (resolveTransitionRequest(ctx.turns) ?? projectedQuantityDecision(ctx.turns)) : undefined,
  evidenceGap: (ctx: Context) => ctx.stage === "G" ? (repairVerification(ctx.turns) ?? diagnosticEvidenceGap(ctx.turns) ?? actuationEvidenceGap(ctx.turns) ?? (ctx.allowMeasurementTools ? operatingEvidenceGap(ctx.turns) ?? directObjectiveEvidenceGap(describeProblem(ctx.turns)) : undefined)) : undefined,
  intervention: (ctx:Context) => ctx.stage === "G" ? (assessControlledInterventions(ctx.turns) ?? assessBundledIntervention(ctx.turns)) : undefined,
  recall: (ctx:Context) => recallEngineeringObservation(ctx.turns),
  siteComparison: (ctx: Context) => ctx.allowMeasurementTools && ctx.stage === "G" ? resolveSiteComparison(ctx.turns) : undefined,
  physics: (ctx: Context) => resolveEngineeringRequest(ctx.turns, ctx.audience, ctx.stage, [...publishedStrategies, ...(ctx.relationships?.flatMap(r=>r.verifiedStrategies ?? []) ?? [])], ctx.relationships),
  measurement: (ctx: Context) => ctx.allowMeasurementTools ? resolveQuantityRequest(ctx.turns,ctx.audience) : undefined,
  circuit: (ctx: Context) => ctx.allowMeasurementTools ? resolveCircuitRequest(ctx.turns,ctx.audience) : undefined,
};
type Operation = keyof typeof operations;
type Finding = NonNullable<ReturnType<(typeof operations)[Operation]>>;
type Objective = {question:string;status:"CALCULATED"|"NOT_ESTABLISHED_BY_CALCULATION";requiredEvidence?:string};
function execute(context: Context) {
  const rejected: {operation: Operation; outcome: string; detail: string}[] = [];
  let unresolved: {id: Operation; finding: Finding; detail: string} | undefined;
  for (const id of Object.keys(operations) as Operation[]) {
    const result = operations[id](context);
    if (!result) continue;
    const objectives = "objectives" in result ? result.objectives : undefined;
    const incomplete = context.stage === "G" && result.status === "VALIDATED" &&
      objectives?.some(objective => objective.status === "NOT_ESTABLISHED_BY_CALCULATION");
    const finding = incomplete ? {...result, status: "MISSING_EVIDENCE" as const} : result;
    const candidate = {id, finding};
    if (context.stage !== "G") return candidate;
    const mismatch = finding.status === "VALIDATED" ?
      incompatiblePublishedQuantity(context.turns, finding.calculations) : undefined;
    if (!mismatch) {
      if (!rejected.length) return candidate;
      return {id, finding: {...finding, request: {...finding.request, objectiveVerification: {
        rejected, selected: id, outcome: finding.status
      }}}};
    }
    const {detail} = mismatch;
    rejected.push({operation: id, outcome: "OBJECTIVE_MISMATCH", detail});
    unresolved ??= {id, finding: result, detail};
  }
  if (unresolved) return {id: unresolved.id, finding: {
    title: "The requested result is undetermined", detail: unresolved.detail,
    status: "MISSING_EVIDENCE" as const, calculations: [], objectives: undefined,
    request: {...unresolved.finding.request, objectiveVerification: {rejected, outcome: "MISSING_EVIDENCE"}}
  }};
}

function investigateQuantity(context: Context, goal: QuantityObjective) {
  const scoped = {...context, turns:goal.turns};
  const attempts: {operation:Operation; outcome:string}[] = [];
  let requirement: string | undefined;
  for (const operation of ["physics", "measurement", "circuit"] as const) {
    const finding = operations[operation](scoped);
    if (!finding) {
      attempts.push({operation, outcome:"INAPPLICABLE"});
      continue;
    }
    const last = finding.calculations.at(-1);
    const matched = last && "unit" in last && typeof last.unit === "string" &&
      units[last.unit] === goal.quantity && "value" in last && typeof last.value === "number" && Number.isFinite(last.value);
    const mismatch = finding.status === "VALIDATED" && incompatiblePublishedQuantity(goal.turns, finding.calculations);
    if (finding.status === "VALIDATED" && matched && !mismatch) {
      attempts.push({operation, outcome:"VERIFIED"});
      return {goal, finding, attempts, requirement:undefined};
    }
    attempts.push({operation, outcome:finding.status === "VALIDATED" ? "OBJECTIVE_MISMATCH" : finding.status});
    if (mismatch) requirement ??= mismatch.detail;
    if (finding.status === "MISSING_EVIDENCE") {
      requirement ??= finding.detail;
      // Preserve applicability and contradictory-evidence decisions from the physics planner.
      // A less constrained calculator cannot override them.
      if (operation === "physics") break;
    }
  }
  return {goal, attempts, requirement:requirement ??
    "Obtain a measurement of " + goal.quantity + " for the same component and operating condition, or supply the inputs to an applicable relationship."};
}

// Distinct experiments must each supply their own observations. Never carry
// one component's operands into another component's solver.
export function investigateEngineeringObjectives(context: Context) {
  const text = context.turns.at(-1)?.trim() ?? "";
  const goals = context.stage === "G" && context.allowMeasurementTools && coordinatedQuantityGoals(context.turns);
  if (goals) {
    const results = goals.map(goal => investigateQuantity(context, goal));
    const objectives: Objective[] = results.map(({goal, finding, requirement}) => finding
      ? {question:goal.question, status:"CALCULATED"}
      : {question:goal.question, status:"NOT_ESTABLISHED_BY_CALCULATION", requiredEvidence:requirement});
    return {
      title:results.map(({goal,finding}) => finding?.title ?? goal.quantity + " is undetermined").join(" · "),
      detail:results.map(row => row.finding?.detail ?? row.requirement).join("\n\n"),
      status:results.every(row => row.finding) ? "VALIDATED" as const : "MISSING_EVIDENCE" as const,
      objectives, calculations:results.flatMap(row => Array.from<Finding["calculations"][number]>(row.finding?.calculations ?? [])),
      request:{kind:"COORDINATED_QUANTITIES", version:1, goals:results.map(row => ({
        quantity:row.goal.quantity, attempts:row.attempts, evidence:row.finding?.request
      }))},
    };
  }
  const claim = context.stage === "G" && context.allowMeasurementTools && separateEvidenceClaim(context.turns);
  if (claim) {
    const scalar = execute({...context, turns:[claim.primary]});
    // A numeric result cannot verify a separate physical observation. Existing
    // scoped outcome retrieval can identify the observable or a published check.
    if (scalar?.finding.status === "VALIDATED" && scalar.finding.calculations.length &&
        !incompatiblePublishedQuantity([claim.primary], scalar.finding.calculations)) {
      const requirement = "Obtain independent evidence that establishes " + claim.claim + " under the same operating conditions.";
      const objectives: Objective[] = [
        {question:claim.primary, status:"CALCULATED"},
        {question:claim.claim, status:"NOT_ESTABLISHED_BY_CALCULATION", requiredEvidence:requirement}
      ];
      return {...scalar.finding, status:"MISSING_EVIDENCE" as const, outcomeHypothesis:claim.claim,
        detail:scalar.finding.detail + " " + requirement, objectives};
    }
  }
  const parts = text.split(/(?<=\?)\s+/);
  if (context.stage === "G" && context.turns.length === 1 && text.length <= 3500 &&
      parts.length > 1 && parts.length <= 4 && parts.every(part => part.endsWith("?") && /[.!]\s+/.test(part))) {
    const experiments = parts.map(question => ({question, result:execute({...context,turns:[question]})}));
    const completed = experiments.flatMap(({result}) => result ? [result] : []);
    if (completed.length) {
      const objectives:Objective[] = experiments.map(({question,result}) => result?.finding.status === "VALIDATED"
        ? {question,status:"CALCULATED"}
        : {question,status:"NOT_ESTABLISHED_BY_CALCULATION",requiredEvidence:result?.finding.detail ?? "No verified operation established this objective."});
      return {
        title:completed.map(r=>r.finding.title).join(" · "),
        detail:experiments.map(({question,result}) => result?.finding.detail ?? "Unresolved objective: " + question).join("\n\n"),
        status:objectives.every(o=>o.status==="CALCULATED") ? "VALIDATED" as const : "MISSING_EVIDENCE" as const,
        request:{experiments:experiments.map(({result})=>result ? {operation:result.id,request:result.finding.request} : null)},
        objectives,
        calculations:completed.flatMap(r=>Array.from(r.finding.calculations as readonly Finding["calculations"][number][])),
      };
    }
  }
  const selected = execute(context);
  if (!selected) return;
  const finding = selected.finding;
  return {
    ...finding,
    detail: finding.detail ?? "Verify the requested result with applicable evidence.",
    objectives: "objectives" in finding ? finding.objectives : undefined,
  };
}
