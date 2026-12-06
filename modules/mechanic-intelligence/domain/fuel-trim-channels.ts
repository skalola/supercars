// A PID identifies the quantity. A bank identifies where it was measured.
// Column names alone never establish which percentage belongs to which row.
const metric = /\b(?:stft|ltft|short[- ]term (?:fuel )?trim|long[- ]term (?:fuel )?trim|(?:total|combined) (?:fuel )?(?:trim|correction))\b/g;
const bank = /\b(?:b([12])|bank (one|two|[12]))\b/g;

function bankNumber(hit: RegExpMatchArray) {
  return hit[1] ?? (hit[2] === "one" ? "1" : hit[2] === "two" ? "2" : hit[2]);
}

export function hasIndividualFuelTrim(text: string) {
  return /\b(?:stft|ltft|(?:short|long)[- ]term (?:fuel )?trim)\b/.test(text);
}

export function fuelTrimChannelComparison(statements: readonly string[]) {
  const metrics = new Set<string>();
  const channels = new Set<string>();
  const banks = new Set<string>();
  for (const line of statements) {
    const names = [...line.matchAll(metric)];
    if (!names.length) continue;
    const bankLabels = [...line.matchAll(bank)].map(match => ({
      value: bankNumber(match),
      start: match.index, end: match.index + match[0].length,
    }));
    for (const label of bankLabels) banks.add(label.value);
    for (const name of names) {
      const kind = /^(?:stft|short)/.test(name[0]) ? "short-term trim (STFT)" : /^(?:ltft|long)/.test(name[0]) ? "long-term trim (LTFT)" : "total fuel correction";
      metrics.add(kind);
      const end = name.index + name[0].length;
      const adjacent = bankLabels.filter(label =>
        label.start >= end ? /^\s*(?:(?:on|from|for) )?$/.test(line.slice(end, label.start))
          : label.end <= name.index && /^\s*[:=]?\s*$/.test(line.slice(label.end, name.index)));
      channels.add(adjacent.length === 1 ? `${kind} on bank ${adjacent[0].value}` : kind);
    }
  }
  if (!metrics.size || (metrics.size === 1 && banks.size < 2)) return;
  const fields = [...channels].join(" and ");
  const reasons = [metrics.size > 1 && "different trim metrics", banks.size > 1 && "different cylinder banks"].filter(Boolean).join(" and ");
  return { title: "Match the fuel-trim channels before comparing speeds",
    detail: `The scan note names ${fields}. A comparison across ${reasons} cannot isolate the effect of engine speed.`,
    question: "What were the total fuel corrections for the same bank at warm closed-loop idle and at steady raised RPM?" };
}

// A cropped scan record is evidence that values were reported, but the visible
// column order cannot supply a missing PID, cylinder bank or operating point.
export function isFuelTrimDocument(text: string) {
  return /\bfuel[- ]trim\b/.test(text) && /\b(?:printout|scan(?:ner)?|log|sheet|screenshot|capture|columns?|headings?|labels?)\b/.test(text);
}

export function incompleteFuelTrimRecord(statements: readonly string[], updates: readonly string[] = []) {
  const text = statements.join(". ");
  const percentages = text.match(/[+-]?(?:\d+\.)?\d+\s*%/g);
  if (!percentages?.length || !isFuelTrimDocument(text)) return;
  const missing = /\b(?:cut off|cropped|missing|unreadable|illegible|unlabeled|unknown|not (?:visible|shown|recorded|printed)|can't see)\b/;
  const absent = statements.filter(line => missing.test(line)).join(" ");
  const clarifiedMetric = updates.some(line => /^(?:(?:both|the) (?:values|readings|percentages) (?:are|were) |both (?:are|were) )?(?:stft|ltft|total (?:fuel )?trim|(?:short|long)[- ]term (?:fuel )?trim)$/.test(line));
  const metricMissing = !clarifiedMetric && (![...text.matchAll(metric)].length || /\b(?:trim type|metric|pid|channel name)\b/.test(absent));
  const speedMissing = !/\bidle\b/.test(text) || !/\b\d[\d,]*\s*rpm\b/.test(text) || /\b(?:speed|rpm|operating points?)\b/.test(absent);
  const visibleBanks = [...new Set([...text.matchAll(bank)].map(bankNumber))];
  const bankMissing = !visibleBanks.length || /\bbank (?:label|identity|number)\b/.test(absent);
  const gaps = [metricMissing && "trim type", speedMissing && "engine speed for each reading", bankMissing && "bank identity"].filter(Boolean);
  if (!gaps.length) return;
  const labels = visibleBanks.length ? ` The record identifies bank ${visibleBanks.join(" and bank ")}.` : "";
  const names = [...new Set([...text.matchAll(metric)].map(hit => hit[0]))];
  const retainedMetric = !metricMissing && names.length === 1 ? ` The named channel is ${names[0]}.` : "";
  const question = gaps.length !== 1 ? "Can you share the labeled rows for one bank at idle and steady raised RPM, including the trim channel?"
    : metricMissing ? "Which trim channel was used for each reading?"
    : speedMissing ? "What were the engine speeds for the readings taken on the same bank?"
    : "Which bank supplied each reading?";
  return { title: "Recover the missing scan labels",
    detail: `The scan shows ${percentages.join(" and ")}.${labels}${retainedMetric} The ${gaps.join(" and ")} must be identified before these values can support a comparison.`,
    question };
}
