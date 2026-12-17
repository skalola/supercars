import { describeProblem } from "./problem";
import { solveDCNetwork } from "./dc-network";
import { resistorConnections } from "../resistor-topology";
import { eligiblePhysicsRequest } from "./engineering-finding";

// A component value in a question identifies a load. It is not an additional
// resistor in the reported network.
export function drivenNetworkObjectives(turns: readonly string[]) {
  if (turns.length !== 1 || !eligiblePhysicsRequest(turns)) return;
  const parsed = /^([^?!]+[.!])\s+(?:what is|calculate|determine|find) (?:the )?(total |supply )?current,? and (?:how much |(?:the )?)voltage (?:appears |is dropped )?across (?:the )?([\d.]+\s*(?:[km]?ohms?|[kM]?Ω)) resistor[?.]?$/i.exec(turns[0].trim());
  if (!parsed) return;
  const [,report,qualified,selector] = parsed;
  const missing = (detail:string) => ({title:"The requested circuit results need more evidence",detail,
    status:"MISSING_EVIDENCE" as const,calculations:[],request:{kind:"DRIVEN_NETWORK_OBJECTIVES",missing:detail}});
  const layout = resistorConnections(report)?.layout;
  if (!layout) return missing("Confirm how the resistors are connected to the source before determining current and component voltage.");
  // Limit the shorthand to one explicitly driven pair. More complex graphs
  // belong to the named-node solver.
  if (!/\btwo (?:ideal )?resistors\b/i.test(report) || !/\b(?:source|supply) (?:powers|drives|feeds)\b/i.test(report) ||
      /\b(?:rated|maximum|minimum|nominal|additional|except|estimated|AC|unknown|internal|shorted|open|switch|tolerance|measured later)\b/i.test(report))
    return missing("Establish the actual source voltage and complete operating circuit.");
  const pairReport = /^(?:an? |the )?[\d.]+\s*(?:[mk]?V|volts?) (?:DC )?(?:source|supply) (?:powers|drives|feeds) two (?:ideal )?resistors of [\d.]+\s*(?:[km]?ohms?|[kM]?Ω) and [\d.]+\s*(?:[km]?ohms?|[kM]?Ω) in (?:series|parallel)[.!]$/i;
  if (!pairReport.test(report)) return missing("Confirm that the reported source drives only the two stated resistors in this configuration.");
  const facts = describeProblem([report]);
  const resistors = facts.active.filter(q=>q.dimension==="resistance");
  const sources = facts.active.filter(q=>q.dimension==="voltage");
  if (facts.unresolved.length || facts.active.length!==3 || resistors.length!==2 || sources.length!==1 ||
      facts.active.some(q=>q.role!=="REPORTED") || sources[0].normalized.value<0)
    return missing("Identify the source voltage and the two operating resistances.");
  const wanted = describeProblem([selector]).active[0];
  const target = resistors.find(q=>wanted?.dimension==="resistance" && q.normalized.value===wanted.normalized.value);
  if (!target) return missing("The requested "+selector+" resistor is absent from the reported network. Identify the intended load.");
  if (layout==="parallel" && !qualified) return missing("Specify whether current means source current or current in a particular parallel branch.");
  const branches = resistors.map((q,i)=>({id:q.id,source:q.id,ohms:q.normalized.value,
    from:layout==="series" && i===1 ? "mid":"positive", to:layout==="series" && i===0 ? "mid":"return"}));
  const solved = solveDCNetwork({branches,positive:"positive",reference:"return",volts:sources[0].normalized.value});
  if (!solved.ok || !solved.driven) return missing("Confirm finite positive resistances and a valid DC source.");
  const branch = branches.find(b=>b.id===target.id)!;
  const current = solved.driven.supplyAmps;
  const voltage = solved.driven.nodes[branch.from]-solved.driven.nodes[branch.to];
  const args = facts.active.map(q=>q.id);
  const calculations = [{op:"supply_current",args,value:current,unit:"A"},
    {op:"branch_voltage",args:[...args,target.id],value:voltage,unit:"V"}];
  return {title:"Source current: "+Number(current.toPrecision(9))+" A · voltage across the "+selector+" resistor: "+Number(voltage.toPrecision(9))+" V",
    detail:"The "+layout+" network uses the reported source and both resistances. The voltage is the potential difference between the selected resistor’s terminals.",
    status:"VALIDATED" as const,calculations,request:{kind:"DRIVEN_NETWORK_OBJECTIVES",layout,branch:branch.id,residual:solved.relativeResidual}};
}
