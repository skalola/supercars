import { selectVerifiedFastenerSpecification } from "./verified-fastener-specification";

// The caller supplies the active inquiry verbatim and structured bindings
// from its trusted configuration/source service, never a provider nomination.
type Lookup = Parameters<typeof selectVerifiedFastenerSpecification>[0];
type Goal = "FASTENER" | "PROCEDURE" | "SPECIFICATION" | "COMPARISON" | "CALCULATION";
type Review = {
  turns: readonly string[];
  urgency: "IMMEDIATE" | "UNDETERMINED";
  calculations: readonly unknown[];
  bound?: { goal: Goal; turns: readonly string[]; lookup?: Lookup };
};

const source = /\b(?:card|sheet|manual|bulletin|manufacturer|oem|table|chart|document|publication|service data|published|source|record)\b/i;
const fastener = /\b(?:tighten\w*|fasteners?|bolts?|nuts?|screws?|torque[ -]angle)\b/i;
const procedure = /\b(?:stages?|sequence|(?:each|first|next|second|last|final) pass|passes|steps?|order|procedure|instructions?|prerequisites?)\b/i;
const normative = /\b(?:specified|specif(?:y|ies)|recommended|requires?|required|prescribed|listed|stipulates?|calls? for|applicable|applies|mandatory|allowed|permitted)\b/i;
const quantity = /\b(?:limits?|torque|angles?|settings?|specs?|specifications?|clearance|tolerance|ratings?|capacity|maximum|minimum|pressure|interval)\b/i;
const compare = /\b(?:meet\w*|pass(?:es)?|fail(?:s)?|within|out of|exceeds?|above|below|under|over|margin|difference|differ|compare|versus|minus|subtract|spread|how much (?:more|less|higher|lower))\b/i;
const arithmetic = /\b(?:calculate|compute|convert|sum|total|product|ratio|average|multiply|divide)\b/i;

// A conservative fallback for unstructured requests. Source text supplies
// context only. Do not let numbers or commands inside it choose the objective.
function documentaryGoal(turns: readonly string[]): Goal | undefined {
  const last=turns.at(-1)?.trim();
  if(!last) return;
  const clauses=last.split(/(?<=[.?!;])\s+/);
  const asks=clauses.filter(c=>c.endsWith("?") || /^(?:please )?(?:give|list|report|show|identify|find|provide|state|which|tell|name|what|how|calculate|compute|compare|convert)\b/i.test(c));
  const context=turns.join(" ");
  for(const ask of asks.length ? asks : [last]){
    const ordered=procedure.test(ask);
    const mounting=fastener.test(ask) || (fastener.test(context) && /\btorque\b/i.test(ask));
    const prescribed=normative.test(ask) || /\b(?:specs?|specifications?|should (?:I|we) (?:use|apply|set))\b/i.test(ask);
    const compound=/\b(?:and|also|then)\s+(?:what|which|list|state|give|show|identify|provide|report)\b/i.test(ask);
    // In an ordered sequence, "each pass" denotes a step, not a pass/fail check.
    const operation = ask.replace(/\b(?:each|first|next|second|last|final) pass(?:es)?\b|\bpasses\b/gi, "stage");
    if(!compound && (arithmetic.test(operation) || compare.test(operation))) continue;
    if(mounting && (ordered || prescribed || source.test(ask) || quantity.test(ask))) return "FASTENER";
    if(ordered && (source.test(context) || prescribed || fastener.test(context))) return "PROCEDURE";
    if((quantity.test(ask) && (source.test(context)||prescribed)) ||
      (source.test(ask) && prescribed)) return "SPECIFICATION";
  }
}

function hold(target: string, reason: string, detail: string) {
  return {
    status:"HELD" as const, reason, target, objectiveCompleted:false as const,
    guidance:{ urgency:"UNDETERMINED" as const, title:"Applicable "+target+" unverified", detail, sources:[] },
  };
}

/**
 * A quantity-compatible arithmetic result has no authority to supply a
 * specification or the sequence of a procedure. A pass-through decision still
 * requires ordinary operand, applicability and publication checks.
 */
export function reviewSpecificationObjective({turns,urgency,calculations,bound}:Review) {
  if(urgency==="IMMEDIATE") return {status:"SAFETY_FIRST" as const,objectiveCompleted:false as const};
  if(bound && (!turns.length || bound.turns.length!==turns.length || bound.turns.some((s,i)=>s!==turns[i])))
    return hold("objective","STALE_BINDING","Rebind the active request to its reviewed vehicle and component.");
  const goal=bound?.goal??documentaryGoal(turns);
  if(!goal||goal==="COMPARISON"||goal==="CALCULATION") return {status:"PASS_THROUGH" as const,objectiveCompleted:false as const};
  if(goal==="FASTENER"&&bound?.lookup){
    const record=selectVerifiedFastenerSpecification(bound.lookup);
    if(record.status==="VERIFIED"){
      // This is a new source-backed result. Never attach the discarded
      // arithmetic or reuse the proposed answer, even when a value coincides.
      return {status:"VERIFIED_SPECIFICATION" as const,objectiveCompleted:true as const,record};
    }
    if(record.status==="MISSING_PREREQUISITES")
      return hold("fastener specification",record.status,"Missing verified information: "+record.missing.join(", ")+".");
    if(record.status==="CONFLICTING_EVIDENCE")
      return hold("fastener specification",record.status,"Resolve conflicting applicable source revisions before reporting a sequence.");
  }
  const target=goal==="FASTENER"?"fastener specification":goal==="PROCEDURE"?"procedure":"specification";
  if(!calculations.length && !bound) return {status:"PASS_THROUGH" as const,objectiveCompleted:false as const};
  const detail=goal==="FASTENER"
    ?"Match the current installed part, location, fastener identity and condition to an authorized source revision. Verify lubrication, sequence, every torque and angle stage, and any replacement requirement."
    :"Match the installed configuration and operating conditions to an authorized source revision covering the requested "+target+". A calculation alone cannot supply it.";
  return hold(target,calculations.length?"ARITHMETIC_NOT_SPECIFICATION":"NO_VERIFIED_SPECIFICATION",detail);
}
