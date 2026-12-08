/** A receipt is scoped to one previously bound physical comparison. The caller
 * establishes permission, sampling conditions, reference basis and site identity.
 * The verifier recomposes each result from its declared operands in one unit.
 */
export type PairedFinding = {op:string;args:string[];value:number;unit:string;ok:true};
export type PairedObligation = {
  operation: "site_ratio" | "difference";
  operands: readonly [string,string];
  unit: string;
};

export function verifyPairedFindings(
  obligations:readonly PairedObligation[],
  measured:ReadonlyMap<string,number>,
  candidates:readonly PairedFinding[],
) {
  const checks=obligations.map(goal=>{
    const matching=candidates.filter(c=>c.op===goal.operation && c.unit===goal.unit &&
      c.args.length===2 && c.args.every((id,i)=>id===goal.operands[i]));
    if(matching.length!==1)return {goal,outcome:"MISSING_OR_AMBIGUOUS_FINDING" as const};
    const [left,right]=goal.operands.map(id=>measured.get(id));
    if(left===undefined || right===undefined || !Number.isFinite(left) || !Number.isFinite(right) ||
      (goal.operation==="site_ratio" && right===0))return {goal,outcome:"INVALID_EVIDENCE" as const};
    const value=matching[0].value;
    const reconstructed=goal.operation==="site_ratio"?value*right:value+right;
    // The difference tool publishes nine significant figures. Bound its maximum
    // decimal rounding error separately from reconstruction in binary floating point.
    const rounding = goal.operation === "difference" && left !== right
      ? 0.5 * 10 ** (Math.floor(Math.log10(Math.abs(left - right))) - 8) : 0;
    const tolerance=rounding + 16*Number.EPSILON*Math.max(Math.abs(left),goal.operation==="difference"?Math.abs(right):0,Math.abs(reconstructed),Number.MIN_VALUE);
    const verified=Number.isFinite(tolerance) && Number.isFinite(value) && Number.isFinite(reconstructed) && Math.abs(reconstructed-left)<=tolerance;
    return {goal,outcome:verified?"VERIFIED" as const:"NUMERIC_MISMATCH" as const};
  });
  const complete=checks.length>0 && candidates.length===checks.length &&
    checks.every(c=>c.outcome==="VERIFIED") && new Set(checks.map(c=>c.goal.operation)).size===checks.length;
  return {version:1,complete,checks};
}
