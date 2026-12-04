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
