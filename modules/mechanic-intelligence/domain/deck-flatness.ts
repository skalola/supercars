import { convertWorkshopLength } from "./workshop-units";
import { measurementStatements } from "./measurement-report";
import { numeral, reading } from "./measurement-quantity";

const unit = String.raw`(?:mm|millimet(?:er|re)s?|inch(?:es)?|in)\b(?![/\w])`;
const quantity = new RegExp(String.raw`(?<![\d.,/])(${numeral})\s*(${unit})`, "g");
const spanPattern = new RegExp(String.raw`\b(?:over|per|along|across)\s+(?:a |any )?(${numeral})\s*(${unit})`, "g");
export const limitLabel = /\b(?:limit|spec(?:ification)?|maximum (?:permitted|allowed|allowable|warpage|distortion|flatness)|max(?:imum)? permissible)\b/;
export const uncertain = /\b(?:no|not|never|if|maybe|either|or|about|under|at least|less than|more than|estimated|minimum|possibly|different head|another head|hypothetical|unsure)\b|n['’]t\b|±|[<>=~]|\d\s*[-–/]\s*\d/;
export const rounded = (value: number) => Number(value.toFixed(9));
function millimeters(value: string, units: string) {
  const result = reading(value, units);
  return rounded(convertWorkshopLength(result.value, result.unit === "in" ? "in" : "mm"));
}

export function deckFlatnessFinding(report: string, surface: "head" | "block", relationship: string): { topic: "flatness"; detail: string; question?: string } {
  const inquiry = { topic: "flatness" as const, detail: relationship,
    question: `What was the largest measured gap, and what upper limit applies to that same ${surface} face and span?` };
  const otherSurface = surface === "head" ? /\bblock\b/ : /\bhead\b(?![- ]gasket)|\b(?:bore|liner) (?:height|protrusion)\b/;
  if (otherSurface.test(report) || /\b(?:manifold face|bank [12]|(?:left|right|other|another|different) (?:head|block|deck|bank|span))\b/.test(report)) return inquiry;
  const points = [];
  for (const clause of report.split(/[;\n]|\.(?=\s|$)|,\s+|\band\s+(?=(?:the )?(?:flatness|limit|spec|maximum|gap))/)) {
    const statement = measurementStatements(clause);
    const spans = [...statement.matchAll(spanPattern)];
    const body = statement.replace(spanPattern, "");
    const quantities = [...body.matchAll(quantity)];
    if (!quantities.length) continue;
    if (/\b(?:blade|feeler gauge)\b.*\b(?:fits?|pass(?:es)?|no-go)|\b(?:fits?|pass(?:es)?)\b.*\bblade\b/.test(body))
      return { ...inquiry, detail: "A passing blade sets a lower bound at the checked location. Record the thickest passing blade and the next blade that will not enter along the same path." };
    // A manifold, roughness or cutting dimension cannot supply a deck operand.
    if (quantities.length !== 1 || spans.length > 1 || uncertain.test(statement)
      || /\b(?:manifold|bank|roughness|cut|depth|shim|height|thickness|blade|fits?|passes|per|to|through|less|greater|nearly|approximately|might|uncertain|radius|feeler size)\b/.test(body)) return inquiry;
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
  if (samples.length && !limits.length) return { ...inquiry, question: `What upper limit applies to that same ${surface} face and span?` };
  if (!samples.length || limits.length !== 1 || samples.some(p => p.scope !== limits[0].scope)) return inquiry;
  const largest = Math.max(...samples.map(p => p.mm));
  const excess = rounded(largest - limits[0].mm);
  const comparison = excess > 0 ? `${excess} mm above` : "within";
  return { topic: "flatness" as const, detail: `The largest reported gap is ${largest} mm, ${comparison} the supplied limit of ${limits[0].mm} mm. ` +
    (excess > 0 ? "Confirm the reading on the clean face and check the engine's machining criteria before choosing a repair."
      : "This covers the measured paths. Check the other prescribed locations, gasket surface finish and casting condition before reuse.") };
}
