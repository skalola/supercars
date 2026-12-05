import { observedDiagnosticFamilies } from "./driver-observations";
import { normalizeDiagnosticWording, normalizeWheelTireWording } from "./diagnostic-wording";
import { listSourceBackedMechanicFamilies, MECHANIC_100_VERSION } from "./mechanic-100";
import { measurementRevision } from "./measurement-report";

export const DIAGNOSTIC_RETRIEVAL_REVISION = `diagnostic-lexical-v2:${MECHANIC_100_VERSION}`;

const commonWords = new Set("a an the my our it that this car truck vehicle again after and as at before but during for from goes gets has hear having i in into is of on only or sounds then to up when while with".split(" "));
const excludedClause = /\b(?:never|no longer|ruled out|not|without|neither)\b/i;

function terms(text: string) {
  return (normalizeWheelTireWording(text).match(/[a-z0-9]+/g) ?? [])
    .filter((term) => term.length > 1 && !commonWords.has(term))
    .map((term) => term.length > 4 ? term.replace(/(?:ing|ed|s)$/, "") : term);
}

const index = listSourceBackedMechanicFamilies().map((entry) => ({
  entry,
  phrases: entry.family.symptomVariants.map((variant) => [...new Set(terms(normalizeDiagnosticWording(variant)))]),
}));

/** Scores the relevance of a case family. It does not score fault likelihood. */
export function retrieveDiagnosticFamily(observations: readonly string[], selectedSystems: readonly string[]) {
  const selected = new Set(selectedSystems);
  const reports = observations.map((observation) => {
    const revision = measurementRevision(observation);
    const corrected = revision?.mode === "CORRECTION";
    return { text: corrected ? revision.text : observation, supersedesPrior: corrected || /\bno longer\b/i.test(observation) };
  });
  const latestRevision = reports.findLastIndex(({ supersedesPrior }) => supersedesPrior);
  const current = reports.slice(Math.max(0, latestRevision)).map(({ text }) => normalizeDiagnosticWording(text));
  const observed = observedDiagnosticFamilies(current.join(". "));
  const clauses = current.flatMap(text => text.split(/[.!?;\n]+/)
    .filter((clause) => !excludedClause.test(clause)).map((clause) => new Set(terms(clause))));
  const ranked = index.flatMap(({ entry, phrases }) => {
    if (!selected.has(entry.system)) return [];
    const score = Math.max(0, ...phrases.flatMap((phrase) => clauses.map((clause) => {
      const overlap = phrase.filter((term) => clause.has(term)).length;
      if (overlap < 2 || overlap / phrase.length < 0.67) return 0;
      return overlap + overlap / phrase.length;
    })));
    return score ? [{ entry, score }] : [];
  }).sort((left, right) => right.score - left.score);
  const [best, runnerUp] = ranked;
  const observedEntries = index.filter(({ entry }) => selected.has(entry.system) && [...observed].some(id => id === entry.id));
  if (observedEntries.length) {
    const [candidate] = observedEntries;
    if (observedEntries.length > 1 || (best && best.entry.id !== candidate.entry.id)) return undefined;
    return candidate.entry;
  }
  return best && best.score !== runnerUp?.score ? best.entry : undefined;
}
