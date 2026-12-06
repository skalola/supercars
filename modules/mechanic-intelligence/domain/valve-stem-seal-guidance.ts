import { lengthUnit, named, upperLimit } from "./measurement-quantity";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";
import { valveStemSealEvidence as evidence } from "./valve-stem-seal-evidence";

const sealSubject = /\b(?:(?:valve[- ])?(?:stem|valve guide)[- ](?:oil[- ])?seals?|valve (?:oil )?seals?)\b/;
const unrelated = /\b(?:tyre|tire|tpms|schrader|rim|fork seal|brake caliper|hydraulic cylinder)\b/;
const blueExhaust = /\bblue(?:[- ]grey|[- ]gray)? (?:puff|smoke|haze)\b/;
function inScope(text: string) {
  // In "did the purge valve seal?", seal describes the EVAP valve's action.
  const engineText = text.replace(/\b(?:purge|vent|evap)[- ]valve\b/g, "");
  return !unrelated.test(text) && (sealSubject.test(engineText) || blueExhaust.test(text) && !/\b(?:no|never|without) (?:any )?blue\b/.test(text) && /\b(?:exhaust|tailpipe)\b/.test(text));
}
function reply(title: string, detail: string, keys: readonly (keyof typeof evidence)[], question?: string): ConsumerGuidance {
  const references = new Set(keys.map(key => evidence[key].source));
  return { urgency: "UNDETERMINED", title, detail, question,
    sources: [...references].map(source => ({ label: source.publisher + " — " + source.revision, href: source.url })) };
}

const lipDamage = /\b(?:(?:seal(?:ing)? lip|stem seal) (?:is |was |looks? )?(?:cut|split|torn|nicked|hardened|cracked)|(?:cut|split|torn|nicked|hardened|cracked) (?:valve stem seal|seal(?:ing)? lip))\b/;
const guideState = /\b(?:guide (?:clearance|play)|stem[- ]to[- ]guide clearance) (?:measured |is |was )?(above|beyond|over|within) (?:the )?(?:(?:engine|service|factory) )?(?:limit|spec(?:ification)?|range)s?\b/;

// A reported clearance is already a difference. Compare it with a limit for the
// same valve without feeding it back through the bore-minus-stem calculation.
function directClearance(reports: string[], inspection: string) {
  const quantity = new RegExp(String.raw`\d\s*${lengthUnit}(?![\w/])`, "gi");
  if ([...inspection.matchAll(quantity)].length !== 2
    || /\b(?:radial|wobble|side play|roughly|about|minimum|different valve|approx\w*)\b|±|[<>~]|\d\s*[-/]\s*\d/.test(inspection)) return;
  const clauses = reports.flatMap(report => report.split(/,\s+|\s+and\s+/));
  const readings = clauses.filter(c => !/\b(?:limit|maximum|max|spec|or|to|under|over|above|below)\b/.test(c))
    .map(c => named(c, "(?:stem-to-guide|guide) clearance", lengthUnit)).filter(value => value !== undefined);
  const maxima = clauses.filter(c => !/\b(?:or|to|under|over|above|below)\b/.test(c))
    .map(c => upperLimit(c, "(?:(?:stem-to-guide|guide) )?clearance", lengthUnit)).filter(value => value !== undefined);
  const [actual] = readings;
  const [limit] = maxima;
  if (readings.length !== 1 || maxima.length !== 1 || actual.unit !== limit.unit
    || !Number.isFinite(actual.value) || !Number.isFinite(limit.value) || actual.value < 0 || limit.value <= 0) return;
  const excess = Number((actual.value - limit.value).toFixed(9));
  return { over: excess > 0, explanation: `The reported clearance of ${actual.value} ${actual.unit} is ${excess > 0 ? `${excess} ${actual.unit} above` : "within"} the supplied upper limit of ${limit.value} ${limit.unit}.` };
}

export function valveStemSealGuidance(raw: string, earlier?: string): ConsumerGuidance | undefined {
  const text = measurementQuestionStem(raw).toLowerCase();
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const smokeFollowUp = blueExhaust.test(prior) && /\b(?:clears?|disappears?|persists?|smokes?|quart[s]?|lit(?:er|re)s?|oil level)\b/.test(text);
  const continuation = inScope(prior) && (smokeFollowUp || /\b(?:guide (?:clearance|play|bore|work)|(?:upper|maximum) clearance|seal lip|positive seal|umbrella|o-ring|head (?:is |still )?(?:on|off)|protective sleeve)\b/.test(text));
  if (unrelated.test(text) || !(inScope(text) || continuation)) return;

  const revision = measurementRevision(text);
  const current = revision?.text ?? text;
  const inspection = continuation && !revision ? prior + ". " + current : current;
  // The existing measurement route owns the arithmetic when diameters are supplied.
  if (/\bguide (?:bore|id|inside diameter)\b/.test(current) && /\d/.test(current)) return;
  const clauses = inspection.split(/(?<=[?!;])|\.(?=\s|$)|\s+but\s+|,\s*(?=(?:can|should|is it) )/).map(measurementStatements);
  const reports = clauses.filter(c => !/\b(?:if|could|might|would|maybe|possibly|unsure|suspect\w*|no|not|neither|previously|ruled out|checking for|looking for)\b|n['’]t\b/.test(c));
  const damaged = reports.some(c => lipDamage.test(c));
  const states = new Set(reports.flatMap(c => [...c.matchAll(new RegExp(guideState, "g"))])
    .map(match => match[1] === "within" ? "within" : "over"));
  const multipleValves = /\bintake\b/.test(inspection) && /\bexhaust (?:valve|stem|guide|clearance|limit|maximum)\b/.test(inspection)
    || new Set([...inspection.matchAll(/\bcyl(?:inder)?\s*#?\s*(\d+)/g)].map(match => match[1])).size > 1;
  if ((multipleValves && (damaged || states.size || /\d/.test(current))) || states.size > 1)
    return reply("Match each clearance to its valve", "Identify the valve, its measured clearance and the service limit for that same valve before choosing a repair.", ["guide"]);
  const comparison = directClearance(reports, inspection);
  if (comparison && states.size && comparison.over === states.has("within"))
    return reply("Recheck the reported clearance and limit", "The stated result conflicts with the reported dimensions. Verify the measurement, units and reference for the same valve.", ["guide"]);
  if (states.has("over") || comparison?.over) return reply("Address the stem-to-guide clearance",
    (damaged ? "The reported seal lip damage also needs attention. " : "") + (comparison?.explanation ?? "The guide measurement is reported over its service limit.") + " A new seal cannot correct that fit. Inspect the matching stem and guide to determine which requires service.", ["guide", "method"]);
  if (comparison) return reply("The reading meets the supplied upper limit", comparison.explanation + (damaged ? " The reported lip damage still warrants seal service." : " Check the lower limit and remaining guide measurements before judging the fit."), ["guide"]);
  if (damaged) return reply("The reported seal lip damage can let oil past the stem",
    states.has("within") ? "With guide clearance reported within specification, replace the damaged seal with the correct design and recheck oil consumption."
      : "Inspect the stem and measure guide clearance against the engine specification before choosing a seal-only repair.", ["guide", "method"],
    states.size ? undefined : "What did the guide clearance measure on that valve?");
  if (states.has("within")) return reply("The reported guide clearance is within specification",
    "That finding supports the fit at the measured location. Inspect the seal lip and its mounting, then verify the source of any continuing oil consumption.", ["guide"]);

  if (/\bclearance\b/.test(current) && /\d/.test(current)) return reply("Confirm the guide clearance and its limit", "Compare the measured diametral clearance with the service limit for the same valve, using matching units and measurement methods.", ["guide"], "What were the measured clearance and the applicable upper limit?");
  if (/\b(?:sleeve|protective (?:bushing|tool)|keeper grooves?)\b/.test(current) && !/\bo[- ]ring\b/.test(current))
    return reply("Protect the seal lip during installation", "Use the specified protective sleeve as the seal passes the keeper grooves. A groove edge can nick a new lip and create an oil path immediately after service.", ["guide", "method"]);
  if (/\bo[- ]ring\b/.test(current))
    return reply("Locate the O-ring in its specified stem groove", "On this design the O-ring fits in a separate groove below the keepers. Follow its assembly sequence. Fel-Pro describes fitting it after the spring is compressed and before the keepers are installed.", ["design", "method"]);
  if (/\b(?:umbrella|deflector|positive seal|designs?|types?)\b/.test(current)
    || /\b(?:function|meter|control|work)\b/.test(current) && /\b(?:what|how)\b/.test(current) && !blueExhaust.test(current))
    return reply("Identify the stem seal design", evidence.design.relationship, ["design"]);
  if (/\b(?:head (?:is |already )?(?:off|removed)|on the bench|guide work|machining)\b/.test(current) && !/\b(?:without|avoid)\b/.test(current))
    return reply("Finish cylinder head work before fitting the seals", "Install the correct seals after guide work, seat machining and final cleaning. Check the finished stem-to-guide fit before fitting a new seal.", ["method", "guide"]);
  if (/\b(?:replac\w*|instal\w*|servic\w*|head[- ]on|on[- ]engine|remov\w*|head still on)\b/.test(current) && !blueExhaust.test(current))
    return reply("Check whether the head can stay installed", evidence.method.relationship + " Use the engine-specific procedure and tools. Excessive guide clearance calls for guide and stem evaluation before seal replacement.", ["method", "guide"],
      "Which engine and seal design are fitted, and has the guide clearance been checked?");

  if (smokeFollowUp && continuation) return reply("Use the smoke timing and oil-use trend to narrow the source",
    "Record the oil added and distance traveled using the same level-check procedure. Check for external leakage and inspect the crankcase ventilation path for oil carryover. If the engine is turbocharged, include its oil path before deciding on cylinder head work.", ["guide", "smoke"]);
  if (blueExhaust.test(text) || /\b(?:oil consumption|burn\w* oil)\b/.test(text))
    return reply("Trace the oil source before choosing valve seals",
      (blueExhaust.test(text) ? "A blue exhaust puff is consistent with oil burning." : "First establish the oil consumption over a measured distance and check for external leaks.") + " Valve seals and guides are possible paths. Check the oil level trend and crankcase ventilation. Depending on the engine and when smoke appears, oil-control rings or the turbocharger can also be involved.", ["guide", "smoke"],
      /\b(?:startup|start[- ]up|cold start|overnight)\b/.test(text) ? "Does the smoke clear after startup, and how much oil does the engine use between checks?"
        : "When does the smoke appear, and has the oil level been dropping?");
  return reply("Check seal condition and stem-to-guide clearance", evidence.guide.relationship, ["guide"],
    "What did inspection show at the seal lip, and how does the measured guide clearance compare with the engine specification?");
}
