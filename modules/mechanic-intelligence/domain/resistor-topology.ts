// Select an equivalent-resistance equation only for two elements whose connection
// is described. Resistance units alone do not distinguish series from parallel.
export function resistorTopology(report: string): "series" | "parallel" | undefined {
  const sentences = report.split(/[;.!?]\s*/);
  const layouts = new Set<"series" | "parallel">();
  for (const sentence of sentences) {
    const parallel = /\b(?:in parallel|(?:both|each|across)[^.;!?]{0,45}\b(?:same|common) (?:two |pair of )?(?:nodes|terminals))\b/i.test(sentence);
    const series = /\bin series\b/i.test(sentence) ||
      (/\bend[- ]to[- ]end\b/i.test(sentence) && /\b(?:no branch|unbranched)\b/i.test(sentence));
    if (!series && !parallel) continue;
    if (/\b(?:not|never|unsure|unknown|whether|possibly|if|might|could be|may be)\b/i.test(sentence) ||
        /\b(?:are|were|could|might) (?:they|these|the resistors)\b/i.test(sentence)) return;
    if (series) layouts.add("series");
    if (parallel) layouts.add("parallel");
  }
  return layouts.size === 1 ? [...layouts][0] : undefined;
}
