import { convertWorkshopLength } from "./workshop-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementRevision, measurementStatements } from "./measurement-report";
import { valveMotionEvidence as evidence } from "./valve-motion-evidence";

const subject = /\bvalve[- ]springs?\b/;
const number = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
const length = String.raw`(?:mm|millimet(?:er|re)s?|in(?:ch(?:es)?)?)\b`;
const force = String.raw`(?:newtons?|n|lbf|lbs?)\b`;
const spec = /\b(?:spec(?:ification)?|range|min(?:imum)?|max(?:imum)?|at least|at most|nominal|target|limit|should be|calls for|requires?)\b/;
const rounded = (n: number) => Number(n.toFixed(9));
const mm = (n: string, u: string) => rounded(convertWorkshopLength(Number(n), u.startsWith("in") ? "in" : "mm"));
const forceScale = (u: string) => u.startsWith("n") ? 1 : 4.4482216152605;
type Stage = "seat" | "open";
type Load = { stage?: Stage; height: number; low: number; high: number; unit: string; nominal: boolean; reference: boolean };

function reply(method: "springLoad" | "springHeight", title: string, detail: string, question?: string): ConsumerGuidance {
  const ref = evidence[method].source;
  return { urgency: "UNDETERMINED", title, detail, question, sources: [{ label: ref.publisher + " valve spring reference", href: ref.url }] };
}

function clarify(question = "What force did the tester show, at what compressed spring height, and what force limits apply at that same height?") {
  return reply("springLoad", "Match the valve spring force to its test height", evidence.springLoad.relationship, question);
}

const magnitude = String.raw`(?<![-.,/\d])(?<first>${number})\s*(?:(?<firstUnit>${force})?\s*(?<operator>to|through|-|±|\+\/-)\s*(?<last>${number})\s*)?(?<lastUnit>${force})`;
const testHeight = String.raw`(?<heightValue>${number})\s*(?<heightUnit>${length})(?![/\w])`;
const loadAtHeight = new RegExp(String.raw`${magnitude}\s*(?:@|at)\s*(?:a (?:compressed )?height of )?${testHeight}`, "g");
const heightWithLoad = new RegExp(String.raw`(?<![-.,/\d])${testHeight}\s*(?:@|:)\s*${magnitude}`, "g");

// Both common catalog layouts describe a force at a compressed height.
function loadPoint(clause: string): Load | undefined {
  const hits = [...clause.matchAll(loadAtHeight), ...clause.matchAll(heightWithLoad)];
  if (hits.length !== 1) return;
  const [hit] = hits;
  const outside = clause.slice(0, hit.index) + " " + clause.slice(hit.index + hit[0].length);
  if (/[<>≤≥~]|\b(?:about|around|roughly|approximately|over|under|more than|less than)\b/.test(clause)) return;
  if (new RegExp(String.raw`${number}\s*(?:${force}|${length})|±|\+\s*\/\s*-|\bor\b|\b(?:lift|deflection|travel|free length)\b`).test(outside)
    || /\b(?:measured|reads?|tested)\b/.test(clause) && spec.test(clause)) return;
  const { first, firstUnit, last, lastUnit, heightValue, heightUnit, operator } = hit.groups!;
  const height = mm(heightValue, heightUnit);
  const hasSeat = /\b(?:seat|closed|installed)\b/.test(clause);
  const hasOpen = /\b(?:open|nose)\b/.test(clause);
  if (hasSeat && hasOpen) return;
  const reference = spec.test(clause);
  const initial = rounded(Number(first) * forceScale(firstUnit ?? lastUnit) / forceScale(lastUnit));
  const tolerance = operator === "±" || operator === "+/-";
  const lower = tolerance ? rounded(initial - Number(last)) : initial;
  const upper = tolerance ? rounded(initial + Number(last)) : Number(last ?? initial);
  if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(lower) || !Number.isFinite(upper) || lower < 0 || lower > upper || (!reference && last)) return;
  const minimum = /\b(?:minimum|min|at least)\b/.test(clause);
  const maximum = /\b(?:maximum|max|at most)\b/.test(clause);
  if ((minimum || maximum) && (!reference || last || minimum === maximum)) return;
  return { stage: hasSeat ? "seat" : hasOpen ? "open" : undefined, height, low: maximum ? -Infinity : lower,
    high: minimum ? Infinity : upper, unit: lastUnit, nominal: reference && !last && !minimum && !maximum, reference };
}

function compare(sample: Load, ref: Load) {
  const unit = ref.unit.startsWith("n") ? "N" : "lbf";
  const forceAtHeight = rounded(sample.low * forceScale(sample.unit) / forceScale(ref.unit));
  const stage = ref.stage ?? sample.stage;
  const name = stage === "seat" ? "Seat load" : stage === "open" ? "Open load" : "Spring load";
  if (ref.nominal) return `${name} is ${forceAtHeight} ${unit} against a nominal ${ref.low} ${unit} at ${ref.height} mm. An acceptance tolerance is needed.`;
  if (forceAtHeight < ref.low) return `${name} is ${rounded(ref.low - forceAtHeight)} ${unit} below the supplied minimum at ${ref.height} mm.`;
  if (forceAtHeight > ref.high) return `${name} is ${rounded(forceAtHeight - ref.high)} ${unit} above the supplied maximum at ${ref.height} mm.`;
  return `${name} of ${forceAtHeight} ${unit} is within the supplied limits at ${ref.height} mm.`;
}

function geometry(report: string) {
  function singleLength(label: string) {
    const pattern = new RegExp(String.raw`\b(?:${label})\s*(?:(?:was|is|of)\s+|[:=]\s*)?(${number})\s*(${length})(?![/\w])`, "g");
    const matches = [...report.matchAll(pattern)];
    if (matches.length !== 1) return;
    const [hit] = matches;
    if (/^\s*(?:to|through|or|-|±)\s*[\d.]/.test(report.slice(hit.index + hit[0].length))) return;
    return mm(hit[1], hit[2]);
  }
  const installed = singleLength("installed (?:spring )?height");
  const lift = singleLength("net valve lift|retainer travel");
  if (!installed || !lift || !Number.isFinite(installed) || lift >= installed)
    return reply("springHeight", "Confirm the installed height and valve travel", evidence.springHeight.relationship,
      "What were the fitted spring height with the valve closed and the net valve lift or retainer travel?");
  const open = rounded(installed - lift);
  const bind = singleLength("coil[- ]bind height|solid height");
  const detail = `Installed height ${installed} mm minus net valve lift ${lift} mm gives the open spring height.`;
  if (bind === undefined || bind <= 0 || !Number.isFinite(bind)) return reply("springHeight", `Open spring height is ${open} mm`, detail);
  const margin = rounded(open - bind);
  return reply("springHeight", `Open spring height is ${open} mm`, detail + (margin > 0
    ? ` The calculated clearance to coil bind is ${margin} mm. Compare it with the supplier's required clearance.`
    : " The reported dimensions reach or exceed coil bind. Verify the spring and setup before running the engine."));
}

export function valveSpringGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = earlier?.split(/(?:^|\s)A[.)]\s+/i)[0].toLowerCase() ?? "";
  const revision = measurementRevision(stem);
  const continuation = subject.test(prior) && !revision && /^(?:(?:for (?:this|the same) spring[, ]*|the )?(?:seat |open |spring )?(?:spec|range|minimum|maximum)|(?:on |for )?(?:this|the) same spring\b)/.test(stem);
  if (!subject.test(stem) && !continuation) return;
  const text = continuation ? prior + ". " + stem : revision?.text ?? stem;
  if (/\b(?:suspension|clutch spring|fuel pressure regulator)\b/.test(text)) return;
  const report = measurementStatements(text);
  if (/\b(?:not|never|unknown|unverified|unsure|maybe|possibly|if|estimated|previous test|different springs?|other springs?|another spring|other cylinder|didn.t|wasn.t)\b/.test(report)
    || /\bintake\b/.test(report) && /\bexhaust\b/.test(report)) return clarify();
  const identifiers = [/\bbank\s*#?\s*(\d+)\b/g, /\bcyl(?:inder)?\s*#?\s*(\d+)\b/g, /\bspring\s*#\s*(\d+)\b/g];
  if (identifiers.some(pattern => new Set([...report.matchAll(pattern)].map(hit => hit[1])).size > 1)) {
    return clarify("Which seat and open readings belong to this individual spring and specification?");
  }
  const clauses = text.split(/[;\n]|\.(?=\s|$)|,\s*(?=(?:the )?(?:seat|open|spec|measured|range)\b)|\band\s+(?=(?:the )?(?:seat|open|spec|measured|range)\b)/)
    .map(measurementStatements).filter(clause => clause.trim());
  const loadClauses = clauses.filter(clause => new RegExp(String.raw`${number}\s*(?:${force}|psi|kpa)\b`).test(clause));
  if (!loadClauses.length && /\b(?:installed height|installed spring height|coil[- ]bind|open height)\b/.test(text)) return geometry(report);
  const points = loadClauses.map(loadPoint);
  if (!points.length || points.some(point => !point)) return clarify();
  const samples = points.filter((p): p is Load => p !== undefined && !p.reference);
  const refs = points.filter((p): p is Load => p !== undefined && p.reference);
  if (!samples.length || !refs.length) return clarify(samples.length
    ? "What force range does the spring specification give at this compressed height?" : undefined);
  const requests: string[] = [];
  const results: string[] = [];
  const used = new Set<Load>();
  for (const sample of samples) {
    const matches = refs.filter(ref => ref.height === sample.height && (!ref.stage || !sample.stage || ref.stage === sample.stage));
    if (matches.length !== 1 || samples.some(other => other !== sample && other.height === sample.height
      && (!matches[0].stage || !other.stage || other.stage === matches[0].stage))) {
      requests.push("Match the seat and open readings to their respective specifications and repeat any reading taken at a different height.");
      continue;
    }
    used.add(matches[0]);
    results.push(compare(sample, matches[0]));
  }
  if (!results.length) return clarify(requests[0]);
  if (refs.length !== used.size && !requests.length) requests.push("What did the tester read at the remaining specified height?");
  return reply("springLoad", "Valve spring load comparison", results.join(" "), requests[0]);
}
