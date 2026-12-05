import genericData from "@/data/mechanic-codes/generic.json";
import manufacturerData from "@/data/mechanic-codes/manufacturer.json";
import { normalizeDiagnosticMake, type CatalogCodeEntry } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";

const generic: Readonly<Record<string, string>> = genericData;
const manufacturers: Readonly<Record<string, Readonly<Record<string, string>>>> = manufacturerData;

export function lookupDiagnosticCodeEntries(requested: readonly string[], rawMake: string) {
  const make = normalizeDiagnosticMake(rawMake);
  const makeEntries = Object.hasOwn(manufacturers, make) ? manufacturers[make] : undefined;
  const entries: Record<string, CatalogCodeEntry> = {};
  for (const code of new Set(requested)) {
    const scopedTitle = makeEntries?.[code];
    if (scopedTitle && scopedTitle !== generic[code]) entries[code] = { title: scopedTitle, scope: "MAKE", make };
    else if (generic[code]) entries[code] = { title: generic[code], scope: "GENERIC" };
  }
  return entries;
}
