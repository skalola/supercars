import { verifyPairedFindings, type PairedObligation, type PairedFinding } from "./verify-paired-findings";
import { engineeringObservationState, isRatedObservation, type NumericObservation } from "./engineering-perception";
import { calculateEngineering, convertPhysicalUnit } from "./engineering-tools";
import { units } from "./engineering-units";
import { measurementSample, separateSamples } from "./measurement-sample";

const opposingSites: Record<string,string> = {inlet:"outlet", outlet:"inlet", input:"output", output:"input", upstream:"downstream", downstream:"upstream"};
const site = /\b(inlet|outlet|input|output|upstream|downstream)\b/gi;
const magnitudes = /^(?:pressure|rotation|flow|current|speed|force|power)$/;
const namedDimensions: Record<string,string> = {pressure:"pressure", speed:"rotation", flow:"flow", current:"current", force:"force", power:"power"};
type Goal = "SITE_RATIO" | "SIGNED_CHANGE";

function siteOf(clause:string) {
  const hits = new Set([...clause.matchAll(site)].map(hit=>hit[1].toLowerCase()));
  return hits.size === 1 ? [...hits][0] : undefined;
}

function observationClauses(report:string) {
  // Preserve decimal points and offsets. A single site must own each reading.
  return [...report.matchAll(/(?:[^.;?!,]|\.(?=\d))+/g)].flatMap(segment => {
    let start = segment.index!;
    return segment[0].split(/(\band\b)/i).flatMap(text => {
      const offset=start;
      start+=text.length;
      return [{text,start:offset,end:start}];
    });
  });
}

// Bind a measured loss to its path before ordering the readings. Subtraction
// alone cannot identify the path, and a tie has no unique larger operand.
function comparePathLosses(text: string) {
  const query = /\bwhich (?:side|path) (?:accounts for more loss|(?:has|shows) (?:more loss|the (?:greater|larger|higher) (?:loss|drop))),? and by how much\?$/i.exec(text.trimEnd());
  if (!query) return;
  const report = text.slice(0, query.index);
  if (!/\bloaded circuit\b/i.test(report) ||
      /\b(?:unloaded|before|after|later|earlier|nominal|expected|not|might|if|another|different|separate|previously|either|estimated)\b/i.test(report)) return;
  const state = engineeringObservationState([report]);
  if (state.unresolved.size || state.active.length !== 2) return;
  const clauses = observationClauses(report);
  const readings = state.active.map(observation => {
    const clause = clauses.find(c => c.start <= observation.start && observation.end <= c.end);
    if (!clause || units[observation.unit] !== "voltage" || observation.value < 0 || isRatedObservation([report], observation)) return;
    const prefix = report.slice(clause.start, observation.start);
    const match = /\b(feed|return|supply|ground)(?: (?:path|side))? (?:loses|drops)\s*$/i.exec(prefix);
    if (match) return {site:match[1].toLowerCase(), observation};
  });
  const [a,b] = readings;
  if (!a || !b || a.site === b.site || separateSamples(measurementSample([report],a.observation),measurementSample([report],b.observation))) return;
  const unit = a.observation.unit;
  const converted = convertPhysicalUnit(b.observation.value,b.observation.unit,unit);
  const [high,low] = a.observation.value >= converted ? [a,b] : [b,a];
  const delta = calculateEngineering("difference",[high.observation,low.observation],unit);
  if (!delta.ok) return;
  const operands: [string,string] = [high.observation.id,low.observation.id];
  const calculation = {...delta,op:"difference",args:operands};
  const verification = verifyPairedFindings([{operation:"difference",operands,unit}],
    new Map([[a.observation.id,a.observation.value],[b.observation.id,converted]]),[calculation]);
  if (!verification.complete) return;
  const title = delta.value === 0 ? "Both paths have equal loss (difference 0 "+unit+")." :
    "The "+high.site+" path loses "+delta.value+" "+unit+" more than the "+low.site+" path.";
  return {title,detail:a.site+": "+a.observation.quote+"; "+b.site+": "+b.observation.quote+".",
    status:"VALIDATED" as const,calculations:[calculation],request:{kind:"PATH_LOSS_COMPARISON",verification,
      sites:[a,b].map(r=>({site:r.site,observation:r.observation.id}))}};
}

export function resolveSiteComparison(turns:readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 1800) return;
  const original = turns[0];
  const request = /\b(?:give|calculate|determine|find|report|compute|what (?:is|are))\s+(?:the )?(inlet|outlet|input|output|upstream|downstream)[ -]to[ -](inlet|outlet|input|output|upstream|downstream)\s+(?:(pressure|speed|flow|current|force|power)\s+)?ratio\b/i.exec(original);
  if (!request) return comparePathLosses(original);
  const numerator=request[1].toLowerCase(),denominator=request[2].toLowerCase();
  if(opposingSites[numerator]!==denominator)return;
  const dimensionName=request[3]?.toLowerCase();
  const remainder=original.slice(request.index+request[0].length).trim().replace(/[?.!]$/,"").trim();
  const tail=/^(?:and (?:the )?(?:(pressure|speed|flow|current|force|power) )?(increase|rise|difference))?(?:,? (?:including|with) (?:their |the )?units)?$/i.exec(remainder);
  if(!tail || (tail[1] && dimensionName && tail[1].toLowerCase()!==dimensionName))return;
  const report=original.slice(0,request.index);
  if(!/\b(?:simultaneous(?:ly)?|same (?:sample|test|observation|instant|operating point))\b/i.test(report) ||
    /\b(?:not|no|never|before|after|previous|later|earlier|separate|different|uncertain|expected|unloaded|rated|nominal|limit|approximately|if|might|either|another)\b/i.test(report))return;
  const state=engineeringObservationState([report]);
  if(state.active.length!==2 || state.unresolved.size || state.active.some(q=>isRatedObservation([report],q)))return;
  const clauses=observationClauses(report);
  const evidence=new Map<string,NumericObservation>();
  for(const q of state.active){
    const clause=clauses.find(c=>c.start<=q.start && q.end<=c.end);
    const bound=clause && siteOf(clause.text);
    if(!clause || !bound || evidence.has(bound))return;
    // A pressure ratio requires a common absolute zero. Do not silently use gauge readings.
    if(units[q.unit]==="pressure" && (!/\babsolute\b/i.test(clause.text) || /\bgauge\b/i.test(clause.text)))return;
    evidence.set(bound,q);
  }
  const a=evidence.get(numerator),b=evidence.get(denominator);
  if(!a || !b || a.value<0 || b.value<=0 || !magnitudes.test(units[a.unit]) || units[a.unit]!==units[b.unit])return;
  const named=dimensionName ?? tail[1]?.toLowerCase();
  if(named && namedDimensions[named]!==units[a.unit] && !(named==="speed" && units[a.unit]==="speed"))return;
  if(separateSamples(measurementSample([report],a),measurementSample([report],b)))return;
  const goals:Goal[]=tail[2]?["SITE_RATIO","SIGNED_CHANGE"]:["SITE_RATIO"];
  const baseValue=convertPhysicalUnit(b.value,b.unit,a.unit);
  const value=a.value/baseValue;
  if(!Number.isFinite(value))return;
  const ratio={op:"site_ratio",args:[a.id,b.id],value,unit:"1",ok:true as const};
  const calculations:PairedFinding[]=[ratio];
  const obligations:PairedObligation[]=[{operation:"site_ratio",operands:[a.id,b.id],unit:"1"}];
  const measured=new Map([[a.id,a.value],[b.id,baseValue]]);
  const labels=[numerator+"-to-"+denominator+" ratio: "+Number(value.toPrecision(10))+" (dimensionless)."];
  if(goals.includes("SIGNED_CHANGE")){
    // A rise follows the physical path even if the requested ratio is reversed.
    const upstream=["inlet","input","upstream"].includes(numerator)?a:b;
    const downstream=upstream===a?b:a;
    if(tail[2].toLowerCase()==="difference" && upstream===a)return;
    const delta=calculateEngineering("difference",[downstream,upstream],a.unit);
    if(!delta.ok)return;
    calculations.push({...delta,op:"difference",args:[downstream.id,upstream.id]});
    obligations.push({operation:"difference",operands:[downstream.id,upstream.id],unit:a.unit});
    labels.push("Downstream minus upstream: "+delta.value+" "+delta.unit+".");
  }
  const verification=verifyPairedFindings(obligations,measured,calculations);
  if(!verification.complete)return;
  return {title:labels.join(" "),detail:"Both measurements are bound to their reported locations at the same operating point.",
    status:"VALIDATED" as const,calculations,request:{kind:"SITE_COMPARISON",version:1,objectiveTurn:0,goals,verification,
      numerator:{site:numerator,span:[a.start,a.end]},denominator:{site:denominator,span:[b.start,b.end]}}};
}
