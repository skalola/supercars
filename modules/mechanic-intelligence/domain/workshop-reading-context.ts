// In a single instrument reading the location or operating point may precede
// the instrument, follow its name, or follow its value. Keep the leftover text
// intact so the instrument reader must still account for the complete reading.
export function separateReadingContext<K extends string>(text: string, qualifiers: Readonly<Record<K, RegExp>>) {
  const values = new Map<K, string>();
  let body = text;
  for (const key of Object.keys(qualifiers) as K[]) {
    const pattern = qualifiers[key];
    const hits = [...body.matchAll(new RegExp(pattern.source, "g"))];
    if (hits.length > 1) return;
    if (hits.length) {
      const hit = hits[0];
      values.set(key, hit[1] ?? hit[0]);
      body = body.slice(0, hit.index) + " " + body.slice(hit.index + hit[0].length);
    }
  }
  // Preserve decimal points, grouped digits and the punctuation of any other
  // sentence. Only a standalone clause delimiter can separate a qualifier.
  body = body.replace(/(?:^|\s),\s+/g, " ").replace(/,\s*$/, "").replace(/\s+/g, " ").trim();
  return { body, values };
}

export const comparisonRequest = /\b(?:in range|within (?:the )?(?:range|limit|spec)|(?:above|below|outside|over|under) (?:the |this )?(?:range|limit|maximum|minimum)|margin|how (?:far|much) (?:over|under)|how does (?:this|that|it) compare)\b/;
