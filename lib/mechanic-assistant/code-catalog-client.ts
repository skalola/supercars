import { type DiagnosticCatalogEntries } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";

export async function fetchDiagnosticCodeEntries(codes: readonly string[], make: string): Promise<DiagnosticCatalogEntries> {
  const params = new URLSearchParams();
  for (const code of [...codes].sort()) params.append("code", code);
  if (make) params.set("make", make);
  const response = await fetch(`/api/catalog/diagnostic-codes?${params}`, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error("Diagnostic code catalog unavailable");
  const { entries } = await response.json() as { entries: DiagnosticCatalogEntries };
  return entries;
}
