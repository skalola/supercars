import { engineeringObservationState, type NumericObservation } from "./engineering-perception";
import { convertPhysicalUnit } from "./engineering-tools";
import { units } from "./engineering-units";

const ratioGoal = /\b(?:geometric |cylinder )?compression ratio\b/i;
const removalGoal = /\b(?:remove|removing|removal|cut|machin\w*|resurfac\w*)\b/i;
const disposition = /\b(?:enough|allow\w*|permit\w*|above|below|within|meet\w*|remain\w*|can|could|would|will|is there)\b/i;
const ambiguous = /\b(?:unknown|uncertain|estimated|approximately|another|different|other|either|larger|smaller|excluding|except|prior|previous|hypothetical|unrelated|per (?:side|face)|each (?:side|face)|total displacement|all cylinders|bank|left|right|front and rear|maximum|not|never)\b/i;

function surrounding(text:string, q:NumericObservation) {
  // Decimals are inside reading spans. No neighboring measurement may lend its label.
  const prior = text.slice(0,q.start).split(/[;?!]|\.(?:\s|$)|\band\b/i).at(-1) ?? "";
  const after = text.slice(q.end).split(/[;?!]|\.(?:\s|$)|\band\b/i)[0];
  return {prior:prior.trim(), after:after.trim()};
}

export function projectedQuantityDecision(turns:readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 1200) return;
  const text = turns[0];
  const question = text.trim().split(/(?<=[.!?])\s+/).at(-1) ?? "";
  const ratio = ratioGoal.test(question) && /\b(?:what|calculate|compute|determine|find|give|infer|sufficient)\b/i.test(question) && !/\b(?:why|affect|change in|how does)\b/i.test(question);
  const removal = removalGoal.test(text) && disposition.test(question) &&
    /\b(?:minimum|discard|service limit)\b/i.test(text) && /\b(?:thickness|rotor|stock|wall|plate|lining)\b/i.test(text);
  if (ratio === removal || /\b(?:safe|drive|tow|smoke|fire|jack|how to|procedure)\b/i.test(text)) return;
  // A simple scalar contract cannot replace a request with additional objectives.
  if (/\band (?:what|how|why|can|calculate|give|does|is|which)\b/i.test(question)) return;
  const state = engineeringObservationState(turns);
  const roles = new Map<string, NumericObservation>();
  const missing = () => ({
    title:ratio ? "Geometric compression ratio is undetermined" : "Finished thickness is undetermined",
    detail:ratio ? "Identify the swept and clearance volumes of the same cylinder, or its volumes at bottom and top dead center." :
      "Confirm the applicable minimum finished thickness, the initial thickness of the same component, and the total thickness to be removed across all faces.",
    status:"MISSING_EVIDENCE" as const, calculations:[],
    request:{kind:"PROJECTED_QUANTITY", target:ratio ? "compression ratio" : "finished thickness decision",roles:[...roles.keys()]}
  });
  const cylinders = new Set([...text.matchAll(/\bcyl(?:inder)?\s*#?\s*(\d+)\b/gi)].map(match => match[1]));
  if (cylinders.size > 1 || /\b(?:second|opposite|adjacent|remaining) cylinder\b/i.test(text)) return missing();
  const identities = new Set(text.toLowerCase().match(/\b(?:rotor|plate|liner|lining|drum|spacer)\b/g) ?? []);
  if (removal && (identities.size > 1 || (/service limit/i.test(text) && !/minimum|discard|rotor/i.test(text)))) return missing();
  if (/[<>±]|\b(?:at most|at least|up to|range|tolerance|plus or minus|roughly|possibly|might|per face|on each)\b/i.test(text)) return missing();
  if (state.unresolved.size || ambiguous.test(text) || /\b(?:cylinders|rotors|plates|liners)\b/i.test(text)) return missing();
  for (const q of state.active) {
    if (units[q.unit] !== (ratio ? "volume" : "length") || q.value <= 0) return missing();
    const {prior,after} = surrounding(text,q);
    const role = ratio ?
      /\b(?:sweeps|swept volume|displacement)(?: per cylinder)?(?: is| of| measures)?$/i.test(prior) ? "swept" :
      /^of clearance\b/i.test(after) || /\b(?:clearance volume|volume at (?:top dead center|TDC))(?: at (?:top dead center|TDC))?(?: is| of| measures)?$/i.test(prior) ? "clearance" :
      /\bvolume at (?:bottom dead center|BDC)(?: is| of| measures)?$/i.test(prior) ? "total" : undefined :
      /\b(?:minimum(?: finished)?(?: thickness)?|discard (?:limit|thickness)|service limit)(?: for (?:this|the) (?:rotor|plate|lining))?(?: is| of| measures)?$/i.test(prior) ? "minimum" :
      /\b(?:remove|removing|cut|total removal(?: is| of)?)$/i.test(prior) &&
        (/\btotal\b/i.test(prior+" "+after) || /\boverall\b/i.test(after)) ? "removal" :
      /\b(?:measured|measures|initial thickness|current thickness|starting thickness)(?: is| of| was)?$/i.test(prior) ? "initial" : undefined;
    if (!role || roles.has(role)) return missing();
    roles.set(role,q);
  }
  const reference = roles.get(ratio ? "clearance" : "minimum");
  const initial = roles.get(ratio ? (roles.has("swept") ? "swept" : "total") : "initial");
  const cut = roles.get("removal");
  if (!reference || !initial || roles.size !== (ratio ? 2 : 3) || (!ratio && !cut)) return missing();
  const unit = reference.unit;
  const start = convertPhysicalUnit(initial.value,initial.unit,unit);
  const value = ratio ? (roles.has("swept") ? start + reference.value : start) / reference.value :
    start - convertPhysicalUnit(cut!.value,cut!.unit,unit);
  if (!Number.isFinite(value) || (ratio && value <= 1) || (!ratio && value < 0)) return missing();
  const display = Number(value.toPrecision(12));
  const gap = value - reference.value;
  const atLimit = Math.abs(gap) <= 8*Number.EPSILON*Math.max(start,reference.value);
  const below = gap < 0 && !atLimit;
  const title = ratio ? "Geometric compression ratio: "+display+":1" :
    (below ? "Do not make the proposed cut. " : atLimit ? "The projection is at the supplied minimum to calculation precision; there is no verified margin above it. " : "The proposed cut meets the supplied thickness threshold. ")+
      "Projected finished thickness: "+display+" "+unit+".";
  return {title,detail:ratio ? "The ratio divides total cylinder volume at bottom dead center by clearance volume at top dead center." :
    "Subtract the total removal from the starting thickness and compare the result with the supplied minimum of "+reference.value+" "+unit+". Confirm the applicable service procedure before machining.",
    status:"VALIDATED" as const, request:{kind:"PROJECTED_QUANTITY",roles:Object.fromEntries([...roles].map(([role,q])=>[role,q.id]))},
    calculations:[{op:ratio ? "compression_ratio" : "project_finished_thickness",args:[...roles.values()].map(q=>q.id),value,unit:ratio ? "1" : unit}]};
}
