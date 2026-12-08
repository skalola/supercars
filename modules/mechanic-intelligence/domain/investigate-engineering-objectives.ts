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
  for (const id of Object.keys(operations) as Operation[]) {
    const finding = operations[id](context);
    if (finding) return {id,finding};
  }
}

// Distinct experiments must each supply their own observations. Never carry
// one component's operands into another component's solver.
export function investigateEngineeringObjectives(context: Context) {
  const text = context.turns.at(-1)?.trim() ?? "";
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
  return {...finding,objectives:"objectives" in finding ? finding.objectives : undefined};
}
