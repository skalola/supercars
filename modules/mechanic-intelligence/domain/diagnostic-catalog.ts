export const diagnosticCodeToken = "[PBCU][0-3][0-9A-F]{3}";
export const DIAGNOSTIC_CODE_PATTERN = new RegExp(`^${diagnosticCodeToken}$`);
export const MAX_DIAGNOSTIC_CODES = 8;

export type CatalogCodeEntry = { title: string; scope: "GENERIC" } | { title: string; scope: "MAKE"; make: string };
export type DiagnosticCatalogEntries = Readonly<Record<string, CatalogCodeEntry>>;

const aliases: Readonly<Record<string, string>> = { chevy: "chevrolet", merc: "mercedes-benz", mercedes: "mercedes-benz", vw: "volkswagen" };
const makeNames = /\b(?:acura|audi|bmw|buick|cadillac|chevrolet|chevy|chrysler|dodge|ford|geo|gmc|honda|infiniti|jaguar|jeep|kia|lexus|lincoln|mazda|mercedes(?:[- ]benz)?|mercury|mitsubishi|nissan|oldsmobile|plymouth|pontiac|saturn|subaru|suzuki|toyota|volkswagen|vw)\b/gi;

export function normalizeDiagnosticMake(value: string) {
  const slug = value.trim().toLowerCase().replaceAll(" ", "-");
  return Object.hasOwn(aliases, slug) ? aliases[slug] : slug;
}

export function resolveDiagnosticMake(text: string, selectedMake?: string) {
  const named = [...new Set((text.match(makeNames) ?? []).map(normalizeDiagnosticMake))];
  const selected = selectedMake ? normalizeDiagnosticMake(selectedMake) : "";
  if (named.length > 1 || (selected && named.length && selected !== named[0])) return "";
  return named[0] ?? selected;
}
