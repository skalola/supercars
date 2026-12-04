import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";
import { numeral, reading } from "./measurement-quantity";
import { cylinderHeadInspectionEvidence as evidence } from "./cylinder-head-inspection-evidence";

type Topic = keyof typeof evidence;
type Finding = { topic: Exclude<Topic, "trace">; detail: string; supporting?: Topic; question?: string };

const head = /\b(?:cylinder[- ]head|head (?:deck|flatness|warpage|casting|surface finish|roughness|gasket (?:face|surface)))\b/;
const flat = /\b(?:flat(?:ness)?|warp(?:ed|age)?|distortion|straight[- ]?edge|feeler|deck gap|largest gap|gaps?)\b/;
const finish = /\b(?:surface finish|texture|roughness|profilometer|ra|rz|mls)\b/;
const damage = /\b(?:gouge\w*|pit(?:s|ted|ting)?|erosion|eroded|scratch\w*|skim\w*|resurfac\w*|machin(?:e|ed|ing)|material removal)\b/;
const leak = /\b(?:pressure[- ]test\w*|test plate|fixture|bubbles?|crack(?:ed|s)?|porosity|casting leak)\b/;
const followUp = /\b(?:held pressure|lost pressure|pressure drop|flatness|warpage|limit|maximum|spec|gap|bubbles?|fixture|test plate|profilometer|roughness|gouge|straightedge)\b/;
const unit = String.raw`(?:mm|millimet(?:er|re)s?|inch(?:es)?|in)\b(?![/\w])`;
const quantity = new RegExp(String.raw`(?<![\d.,/])(${numeral})\s*(${unit})`, "g");
const spanPattern = new RegExp(String.raw`\b(?:over|per|along|across)\s+(?:a |any )?(${numeral})\s*(${unit})`, "g");
const limitLabel = /\b(?:limit|spec(?:ification)?|maximum (?:permitted|allowed|allowable|warpage|distortion|flatness)|max(?:imum)? permissible)\b/;
const uncertain = /\b(?:no|not|never|if|maybe|either|or|about|under|at least|less than|more than|estimated|minimum|possibly|different head|another head|hypothetical|unsure)\b|n['’]t\b|±|[<>=~]|\d\s*[-–/]\s*\d/;
const rounded = (value: number) => Number(value.toFixed(9));
function millimeters(value: string, units: string) {
  const result = reading(value, units);
  return rounded(result.value * (result.unit === "in" ? 25.4 : 1));
}

function flatnessFinding(report: string): Finding {
  const inquiry = { topic: "flatness" as const, detail: evidence.flatness.relationship,
    question: "What was the largest measured gap, and what upper limit applies to that same head face and span?" };
  if (/\b(?:block deck|manifold face|bank [12]|left head|right head|other head|different span|other span)\b/.test(report)) return inquiry;
  const points = [];
  for (const clause of report.split(/[;\n]|\.(?=\s|$)|,\s+|\band\s+(?=(?:the )?(?:flatness|limit|spec|maximum|gap))/)) {
    const statement = measurementStatements(clause);
    const spans = [...statement.matchAll(spanPattern)];
    const body = statement.replace(spanPattern, "");
    const quantities = [...body.matchAll(quantity)];
    if (!quantities.length) continue;
    if (/\b(?:blade|feeler gauge)\b.*\b(?:fits?|pass(?:es)?|no-go)|\b(?:fits?|pass(?:es)?)\b.*\bblade\b/.test(body))
      return { ...inquiry, detail: "A passing blade sets a lower bound at the checked location. Record the thickest passing blade and the next blade that will not enter along the same path." };
    // A block, manifold, roughness or cutting dimension cannot supply a deck operand.
    if (quantities.length !== 1 || spans.length > 1 || uncertain.test(statement)
      || /\b(?:block|manifold|bank|roughness|cut|depth|shim|height|thickness|blade|fits?|passes|per|to|through|less|greater|nearly|approximately|might|uncertain|radius|feeler size)\b/.test(body)) return inquiry;
    const limit = limitLabel.test(body);
    const label = limit ? /\b(?:limit|spec(?:ification)?|permissible|allowed|allowable|maximum)\b/ : /\b(?:gaps?|warpage|distortion|flatness|out[- ]of[- ]flat)\b/;
    if (!label.test(body) || /\b(?:must be below|strictly|below|either|alternative|example|hypothetical|nominal)\b/.test(body)) return inquiry;
    const [, value, units] = quantities[0];
    const span = spans.length ? millimeters(spans[0][1], spans[0][2]) : undefined;
    if (span !== undefined && (!Number.isFinite(span) || span <= 0)) return inquiry;
    const direction = body.match(/\b(?:full[- ]length|lengthwise|crosswise|diagonal|transverse|longitudinal|local)\b/)?.[0];
    const scope = [span, direction].filter(value => value !== undefined).join(" ");
    const mm = millimeters(value, units);
    if (!Number.isFinite(mm) || mm < 0 || (limit && !mm)) return inquiry;
    points.push({ mm, limit, scope });
  }
  const samples = points.filter(p => !p.limit);
  const limits = points.filter(p => p.limit);
  if (samples.length && !limits.length) return { ...inquiry, question: "What upper limit applies to that same head face and span?" };
  if (!samples.length || limits.length !== 1 || samples.some(p => p.scope !== limits[0].scope)) return inquiry;
  const largest = Math.max(...samples.map(p => p.mm));
  const excess = rounded(largest - limits[0].mm);
  const comparison = excess > 0 ? `${excess} mm above` : "within";
  return { topic: "flatness", detail: `The largest reported gap is ${largest} mm, ${comparison} the supplied limit of ${limits[0].mm} mm. ` +
    (excess > 0 ? "Confirm the reading on the clean face and check the engine's machining criteria before choosing a repair."
      : "This covers the measured paths. Check the other prescribed locations, gasket surface finish and casting condition before reuse.") };
}

// Ra and Rz are different descriptors. Compare a trace only with an upper
// limit stated for that descriptor, in explicit roughness units.
function surfaceFinishFinding(report: string): Finding {
  const generic = { topic: "finish" as const, supporting: "trace" as const, detail: evidence.finish.relationship };
  const measurements = [];
  const roughness = new RegExp(String.raw`(?<![\w.,/])(${numeral})\s*(µm|μm|um|microns?|µin|μin|uin|micro[- ]?inch(?:es)?)\b`, "g");
  for (const clause of report.split(/[;\n]|\.(?=\s|$)|,\s+|\band\s+(?=(?:the )?(?:gasket|ra|rz|limit))/)) {
    const statement = measurementStatements(clause);
    const hits = [...statement.matchAll(roughness)];
    if (!hits.length) continue;
    const descriptors = [...new Set(statement.match(/\b(?:ra|rz)\b/g))];
    if (hits.length !== 1 || descriptors.length !== 1 || uncertain.test(statement)
      || /\b(?:block|nominal|target|range|through|to|below|above|greater|average of)\b/.test(statement)) return generic;
    const value = Number(hits[0][1]);
    if (!Number.isFinite(value) || value < 0) return generic;
    const microinch = /in/.test(hits[0][2]);
    measurements.push({ descriptor: descriptors[0], microns: rounded(value * (microinch ? .0254 : 1)),
      limit: /\b(?:limit|maximum|max)\b/.test(statement) });
  }
  if (measurements.length !== 2) return generic;
  const measured = measurements.find(point => !point.limit);
  const limit = measurements.find(point => point.limit);
  if (!measured || !limit || limit.microns <= 0) return generic;
  if (measured.descriptor !== limit.descriptor) return { ...generic, detail: evidence.trace.relationship,
    question: "Can the shop supply a reading in the same parameter and units as the gasket specification?" };
  const comparison = measured.microns > limit.microns ? "exceeds" : "meets";
  return { topic: "finish", supporting: "trace", detail: `The reported ${measured.descriptor === "ra" ? "Ra" : "Rz"} of ${measured.microns} µm ${comparison} the supplied upper limit of ${limit.microns} µm. This compares surface texture only. Check the sealing land and the specified deck flatness separately.` };
}

function castingFinding(current: string, context: string): Finding {
  const statements = current.split(/(?<=[;!?])|\.(?=\s|$)/).map(measurementStatements);
  const bench = /\b(?:bench|isolated|removed head|head (?:was |is )?off)\b/.test(context)
    && !/\b(?:on[- ]car|in[- ]vehicle|radiator|reservoir|expansion tank|not (?:a |an )?(?:bench|isolated))\b/.test(context);
  const outlet = (part: RegExp) => statements.some(statement => !uncertain.test(statement) && part.test(statement));
  if (bench) {
    const fixture = outlet(/\bbubbles? (?:came |coming |emerg(?:e|ed) |rose |are coming )?(?:from|at) (?:the )?(?:test plate|fixture|plug)\b/);
    const casting = outlet(/\bbubbles? (?:came |coming |emerg(?:e|ed) |rose |are coming )?(?:from|at) (?:the )?(?:casting wall|head casting|casting itself)\b/);
    if (casting || fixture) {
      const details = [];
      if (casting) details.push("The reported bubbles locate a leak path at the casting under the bench test conditions. Document the outlet and have the head assessed against the engine's repair criteria.");
      if (fixture) details.push("Leakage at the test fixture calls for correcting the fixture seal and repeating the isolated test.");
      return { topic: "casting", detail: details.join(" ") };
    }
    const dry = statements.some(s => /\b(?:held pressure|no bubbles (?:seen|observed|appeared))\b/.test(s)
      && !uncertain.test(s.replace(/\bno bubbles (seen|observed|appeared)\b/g, "dry")));
    if (dry && !/\b(?:lost pressure|pressure (?:fell|dropped)|leaked|failed|fixture leak)\b/.test(current))
      return { topic: "casting", detail: "The shop reports no detected leak under those test conditions. Confirm the tested passages, temperature and test duration. Deck flatness and surface condition still need their own checks." };
  }
  if (/\b(?:on[- ]car|radiator|reservoir|expansion tank)\b/.test(current)) return { topic: "casting",
    detail: "An assembled cooling-system test includes the head, block, gasket and external components. Trace the escape point before attributing the loss to the head casting.",
    question: "Where was leakage actually observed during the test?" };
  return { topic: "casting", detail: "A pressure drop alone leaves the outlet unknown. Check the test plate and plugs, then localize any leakage from the isolated casting under the specified shop test conditions.",
    question: "Which circuit was tested, and where did the shop actually see fluid or bubbles emerge?" };
}

export function cylinderHeadInspectionGuidance(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const prior = measurementQuestionStem(earlier ?? "").toLowerCase();
  const continuing = head.test(prior) && followUp.test(stem);
  if (!(head.test(stem) || continuing) || /\b(?:brake rotor|fuel rail|tire|tyre|oil filter|headlight|valve spring (?:load|pressure)|spark plug gap)\b/.test(stem)) return;
  const revision = measurementRevision(stem);
  const current = revision?.text ?? stem;
  const report = continuing && !revision ? prior + ". " + current : current;
  const findings: Finding[] = [];
  const geometry = flat.test(current) || continuing && limitLabel.test(current) && flat.test(prior);
  const deck = /\b(?:deck|flatness|warp\w*|distortion|straight[- ]?edge|largest gap)\b/.test(report);
  if (geometry && deck) findings.push(flatnessFinding(report));
  if (finish.test(current) || continuing && finish.test(prior) && limitLabel.test(current)) findings.push(surfaceFinishFinding(report));
  if (damage.test(current)) findings.push({ topic: "machining", detail: evidence.machining.relationship });
  if (leak.test(current) || continuing && leak.test(prior) && /\bpressure\b/.test(current)) findings.push(castingFinding(current, report));
  // An unmeasured mention of flatness should not displace a more specific question.
  if (findings.length > 1 && findings[0].topic === "flatness" && findings[0].question && !/\d/.test(current)) findings.shift();
  if (!findings.length) return;
  const titles = { flatness: "Compare the cylinder head deck gap with its limit", finish: "Check the finish for the specified gasket",
    machining: "Assess the sealing land before machining", casting: "Locate the leak during the head test" };
  const topics = new Set(findings.flatMap(f => f.supporting ? [f.topic, f.supporting] : [f.topic]));
  return { urgency: "UNDETERMINED", title: titles[findings[0].topic], detail: findings.map(f => f.detail).join(" "),
    question: findings.find(f => f.question)?.question, sources: [...topics].map(topic => {
      const source = evidence[topic].source;
      return { label: source.publisher + " — " + source.revision, href: source.url };
    }) };
}
