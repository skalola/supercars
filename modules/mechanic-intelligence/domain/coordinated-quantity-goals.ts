import { eligiblePhysicsRequest } from "./physics/engineering-finding";
import { units } from "./engineering-units";

const scalarNames = new Set(Object.values(units));
export type QuantityObjective = { quantity: string; question: string; turns: string[] };

// Only distribute an explicit list of scalar tasks over the same stated facts.
// A qualified component, additional condition or causal question needs its own binding.
export function coordinatedQuantityGoals(turns: readonly string[]): QuantityObjective[] | undefined {
  if (turns.length !== 1 || !eligiblePhysicsRequest(turns)) return;
  const request = /^([^?!]+[.!]\s+)(?:calculate|compute|determine|find|give)\s+([^.!?]+)[.!?]?$/i.exec(turns[0]);
  if (!request || !/\d/.test(request[1])) return;
  const terms = request[2].split(/,\s*(?:and\s+)?|\s+and\s+/i);
  if (terms.length < 2 || terms.length > 3) return;
  const names = terms.map(term => term.trim().toLowerCase().replace(/^(?:its|the)\s+/, ""));
  if (names.some(name => !scalarNames.has(name)) || new Set(names).size !== names.length) return;
  return names.map(quantity => {
    const question = "Calculate the " + quantity + ".";
    return {quantity, question, turns:[request[1] + question]};
  });
}

export function separateEvidenceClaim(turns: readonly string[]) {
  if (turns.length !== 1 || !eligiblePhysicsRequest(turns)) return;
  const match = /^([^?!]*[.!]\s+(?:calculate|compute|determine|find|give)\s+[^?!,]+?)[,?]?\s+and\s+(?:say whether|explain whether|can|does|do)\s+(?:these observations|those observations|the measurements|those measurements|this result|that result|this|that|they)\s+(?:alone\s+)?(?:establish(?:es)?|confirm(?:s)?|prove(?:s)?)\s+([^?!.]+)[?!.]?$/i.exec(turns[0]);
  if (!match || match[2].length > 180) return;
  // Overlapping quantity names may be a restatement, or another computable
  // objective. Leave those to the quantity planner.
  const requested = match[1].split(/[.!]\s+/).at(-1)!.toLowerCase().split(/\W+/);
  const claimed = match[2].toLowerCase().split(/\W+/);
  if (claimed.some(word => scalarNames.has(word) && requested.includes(word))) return;
  return {primary:match[1] + ".", claim:match[2].trim()};
}
