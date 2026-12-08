import { z } from "zod";
import { coordinatedQuantityGoals, separateEvidenceClaim } from "../coordinated-quantity-goals";
import { ENGINEERING_DISCOVERY_LIMITS, applicableEngineeringTools, calculateEngineering } from "../engineering-tools";
import { canonicalUnit } from "../engineering-units";
import { investigateEngineeringObjectives } from "../investigate-engineering-objectives";
import { describeProblem } from "./problem";
import { incompatiblePublishedQuantity } from "./verify-published-quantity";

const objectiveId = z.string().regex(/^o[0-9]{1,2}$/);
const readingId = z.string().regex(/^q[0-9]{1,2}$/);
const receiptId = z.string().regex(/^m[0-9]{1,2}$/);
export const mechanicalToolRequestSchema = z.discriminatedUnion("tool", [
  z.strictObject({tool: z.literal("investigate"), objective: objectiveId}),
  z.strictObject({
    tool: z.literal("formula"), objective: objectiveId, operation: z.string().min(1).max(32),
    operands: z.array(readingId).min(1).max(4), unit: z.string().min(1).max(16).optional(),
  }),
]);

export const mechanicalFindingRequestSchema = z.strictObject({
  objective: objectiveId, receipt: receiptId,
  quantity: z.strictObject({value: z.number().finite(), unit: z.string().min(1).max(16)}).optional(),
});

export type MechanicalToolRequest = z.infer<typeof mechanicalToolRequestSchema>;
export type MechanicalFindingRequest = z.infer<typeof mechanicalFindingRequestSchema>;

type Context = Parameters<typeof investigateEngineeringObjectives>[0];
type Investigation = NonNullable<ReturnType<typeof investigateEngineeringObjectives>>;
type Formula = Extract<ReturnType<typeof calculateEngineering>, {ok: true}> & {op: string; args: string[]};
type ScopeLocation = {turn: number; offset: number};
type ObjectiveScope = {turns: readonly string[]; question: string; evidenceOnly?: true; location?: ScopeLocation};
type Receipt =
  | {id: string; objective: string; tool: "investigate"; finding: Investigation | null; location?: ScopeLocation}
  | {id: string; objective: string; tool: "formula"; calculation: Formula; location?: ScopeLocation};
type Rejection = {status: "REJECTED"; reason: string};
export type MechanicalFindingVerification = Rejection |
  {status: "UNVERIFIED"; reason: string; receipt?: string} |
  {status: "MISSING_EVIDENCE"; receipt: string; finding: Investigation} |
  {status: "VERIFIED"; receipt: string; finding: Investigation; corroboratedBy?: string};

const reject = (reason: string): Rejection => ({status: "REJECTED", reason});

function scopes(turns: readonly string[]): ObjectiveScope[] {
  const goals = coordinatedQuantityGoals(turns);
  if (goals) return goals;
  const claim = separateEvidenceClaim(turns);
  if (claim) return [
    {turns: [claim.primary], question: describeProblem([claim.primary]).ask},
    {turns, question: claim.claim, evidenceOnly: true as const},
  ];
  const parts = turns.length === 1 ? turns[0].trim().split(/(?<=\?)\s+/) : [];
  if (parts.length > 1 && parts.length <= 4 &&
      parts.every(part => part.endsWith("?") && /[.!]\s+/.test(part))) {
    let cursor = 0;
    return parts.map(part => {
      const offset = turns[0].indexOf(part, cursor);
      cursor = offset + part.length;
      return {turns: [part], question: describeProblem([part]).ask, location: {turn: 0, offset}};
    });
  }
  return [{turns, question: describeProblem(turns).ask}];
}

function equalScalar(calculation: unknown, quantity: {value: number; unit: string}) {
  if (!calculation || typeof calculation !== "object" ||
      !("unit" in calculation) || typeof calculation.unit !== "string" ||
      !("value" in calculation) || typeof calculation.value !== "number" || !Number.isFinite(calculation.value)) return false;
  const unit = canonicalUnit(quantity.unit);
  return Boolean(unit && unit === canonicalUnit(calculation.unit) &&
    Math.abs(calculation.value - quantity.value) <=
      1e-8 * Math.max(Math.abs(calculation.value), Math.abs(quantity.value)));
}

// Provider arguments name a tool, an objective and reported operand IDs. The
// application owns model budgeting and prose. Receipts and verification stay
// inside this request-scoped session, with no way to submit a fabricated result.
export function createMechanicalToolSession(context: Context) {
  const turns = [...context.turns];
  const report = turns.join(" ");
  const objectives = new Map((turns.length <= 8 && report.length <= 3500 && report.trim() ? scopes(turns) : [])
    .map((scope, index) => {
      const problem = describeProblem(scope.turns);
      const active = problem.active.filter(reading => !reading.sentence.endsWith("?"));
      const tools = context.allowMeasurementTools && !("evidenceOnly" in scope) ?
        applicableEngineeringTools(active, context.audience).slice(0, ENGINEERING_DISCOVERY_LIMITS.maxChoices) : [];
      const id = "o" + index;
      return [id, {scope, problem, active, tools}] as const;
    }));
  const receipts = new Map<string, Receipt>();
  const investigations = new Map<string, Extract<Receipt, {tool: "investigate"}>>();
  let executions = 0;
  const maxExecutions = 12;
  const nextId = () => "m" + receipts.size;

  function investigate(id: string) {
    const cached = investigations.get(id);
    if (cached) return cached;
    const objective = objectives.get(id);
    if (!objective || executions >= maxExecutions) return;
    executions++;
    const finding = investigateEngineeringObjectives({...context, turns: objective.scope.turns});
    const receipt = {id: nextId(), objective: id, tool: "investigate" as const, finding: finding ?? null,
      location: objective.scope.location};
    receipts.set(receipt.id, receipt);
    investigations.set(id, receipt);
    return receipt;
  }

  function execute(input: unknown): {status: "EXECUTED"; receipt: Receipt} | Rejection {
    const parsed = mechanicalToolRequestSchema.safeParse(input);
    if (!parsed.success) return reject("INVALID_TOOL_ARGUMENTS");
    const request = parsed.data;
    const objective = objectives.get(request.objective);
    if (!objective) return reject("UNKNOWN_OBJECTIVE");
    if (request.tool === "investigate") {
      const receipt = investigate(request.objective);
      return receipt ? {status: "EXECUTED", receipt: structuredClone(receipt)} : reject("TOOL_BUDGET_EXHAUSTED");
    }
    if (executions >= maxExecutions) return reject("TOOL_BUDGET_EXHAUSTED");
    if (!objective.tools.some(tool => tool.id === request.operation)) return reject("TOOL_NOT_AVAILABLE");
    const operands = request.operands.map(id => objective.active.find(reading => reading.id === id));
    if (new Set(request.operands).size !== request.operands.length || operands.some(operand => !operand))
      return reject("UNKNOWN_OR_REPEATED_EVIDENCE");
    executions++;
    const result = calculateEngineering(request.operation, operands.flatMap(operand => operand ? [operand] : []), request.unit);
    if (!result.ok) return reject(result.reason);
    const calculation = {...result, op: request.operation, args: request.operands};
    const receipt = {id: nextId(), objective: request.objective, tool: "formula" as const, calculation,
      location: objective.scope.location};
    receipts.set(receipt.id, receipt);
    return {status: "EXECUTED", receipt: structuredClone(receipt)};
  }

  function verifyFinding(input: unknown): MechanicalFindingVerification {
    const parsed = mechanicalFindingRequestSchema.safeParse(input);
    if (!parsed.success) return reject("INVALID_FINDING_ARGUMENTS");
    const request = parsed.data;
    const receipt = receipts.get(request.receipt);
    const objective = objectives.get(request.objective);
    if (!receipt || !objective || receipt.objective !== request.objective) return reject("RECEIPT_OBJECTIVE_MISMATCH");
    const proof = receipt.tool === "investigate" ? receipt : investigate(request.objective);
    const finding = proof?.finding;
    if (receipt.tool === "formula" && request.quantity && !equalScalar(receipt.calculation, request.quantity))
      return reject("FINDING_VALUE_MISMATCH");
    if (proof && finding?.status === "MISSING_EVIDENCE") {
      return {status: "MISSING_EVIDENCE", receipt: proof.id, finding: structuredClone(finding)};
    }
    if (!finding || finding.status !== "VALIDATED" || "evidenceOnly" in objective.scope)
      return {status: "UNVERIFIED", reason: "NO_VERIFIED_OBJECTIVE_FINDING", receipt: receipt.id};
    const terminal = finding.calculations.at(-1);
    if (request.quantity && !equalScalar(terminal, request.quantity)) return reject("FINDING_VALUE_MISMATCH");
    if (receipt.tool === "formula") {
      const calculation = receipt.calculation;
      const mismatch = incompatiblePublishedQuantity(objective.scope.turns, [calculation]);
      const sameInputs = terminal && "args" in terminal && Array.isArray(terminal.args) &&
        terminal.args.length === calculation.args.length && terminal.args.every((id, index) => id === calculation.args[index]);
      if (mismatch || !sameInputs || terminal.op !== calculation.op || !equalScalar(terminal, calculation))
        return {status: "UNVERIFIED", reason: mismatch?.detail ?? "CALCULATION_DOES_NOT_MATCH_VERIFIED_PATH", receipt: receipt.id};
    }
    return {status: "VERIFIED", receipt: receipt.id, finding: structuredClone(finding),
      ...(receipt.tool === "formula" && proof ? {corroboratedBy: proof.id} : {})};
  }

  return {
    objectives: [...objectives].map(([id, objective]) => ({
      id, question: objective.scope.question, target: objective.problem.target, location: objective.scope.location,
      readings: objective.active.map(({id, quote, unit, role, component, source}) => ({id, quote, unit, role, component, source})),
      tools: [{tool: "investigate" as const, id: "investigate", purpose: "Find a verified result or identify missing evidence"},
        ...objective.tools.map(({id, purpose, inputs, applicability}) => ({tool: "formula" as const, id, purpose, inputs, applicability}))],
    })),
    execute, verifyFinding,
    receipts: () => structuredClone([...receipts.values()]),
  };
}

export type MechanicalToolSession = ReturnType<typeof createMechanicalToolSession>;
