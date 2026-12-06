type Reading = { value: number; unit: string };

export const numeral = String.raw`[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)`;
export const lengthUnit = String.raw`(?:mm|millimet(?:er|re)s?|inches|inch|in\.)`;
export const connector = String.raw`\s*(?:(?:was|is|are|were|reads?|measures?|measured|at|of|equals?)\s+|[:=]\s*)?`;
export function upperLimit(text: string, quantity: string, unit: string) {
  const label = `(?:${quantity} (?:upper limit|limit|maximum)|(?:maximum|max|upper limit)(?: permitted| allowed)? ${quantity})`;
  return named(text, label, unit);
}

export function reading(value: string, unit: string): Reading {
  const normalized = /^m/i.test(unit) ? "mm" : /^i/i.test(unit) ? "in" : "rpm";
  return { value: Number(value.replaceAll(",", "")), unit: normalized };
}

export function named(text: string, label: string, unit: string): Reading | undefined {
  const pattern = new RegExp(String.raw`\b(?:${label})${connector}(${numeral})\s*(${unit})(?![\w/])`, "gi");
  const hits = [...text.matchAll(pattern)];
  return hits.length === 1 ? reading(hits[0][1], hits[0][2]) : undefined;
}

export function sweepPair(text: string) {
  const sweepPattern = new RegExp(String.raw`\b(?:sweeps?|swept|swings?|swung|travels?|moved|readings?)\s+(?:from|between)\s+(${numeral})\s*(${lengthUnit})?\s+(?:to|and)\s+(${numeral})\s*(${lengthUnit})(?!\w)`, "gi");
  const sweeps = [...text.matchAll(sweepPattern)];
  if (sweeps.length > 1) return [];
  const sweep = sweeps[0];
  if (sweep) return [reading(sweep[1], sweep[2] ?? sweep[4]), reading(sweep[3], sweep[4])];
  return [named(text, "(?:highest|high|maximum) (?:reading|indication)", lengthUnit),
    named(text, "(?:lowest|low|minimum) (?:reading|indication)", lengthUnit)];
}

export function formatMeasurementAnswer(raw: string, value: string, unit: string, name: string) {
  const choices = [...raw.matchAll(/(?:^|\s)([A-D])[.)]\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(mm|rpm|inches|inch)\b(?=\s*(?:$|[A-D][.)]|\n))/gi)];
  const matching = choices.filter(choice => {
    const result = reading(choice[2], choice[3]);
    return result.unit === unit && result.value === Number(value);
  });
  return matching.length === 1 ? `${matching[0][1].toUpperCase()}) ${matching[0][2]} ${matching[0][3]}`
    : `${name}: ${value} ${unit}`;
}
