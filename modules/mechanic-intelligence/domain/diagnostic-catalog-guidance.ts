import type { CatalogCodeEntry } from "./diagnostic-catalog";

const genericSource = {
  label: "OBDex community code reference",
  href: "https://github.com/foerbsnavi/OBDex/tree/9ba1ffa095f3140d9e21b985b322ddea3134bb60",
};
const makeSource = {
  label: "Community manufacturer code reference",
  href: "https://github.com/Wal33D/dtc-database/tree/04c43d72e7db7197658b6f72fe582c5076d9eee8",
};

export function describeCatalogCode(code: string, entry: CatalogCodeEntry) {
  const saveScan = "Save the full scan, including the module, code status, related codes, and freeze-frame data when available.";
  const exact = "Use the scanner description and service information for the exact vehicle and control module to choose the first test.";
  const safetySystem = /\b(?:airbag|squib|pretensioner|restraint|deployment|inflator|high voltage|high-voltage|antilock|anti-lock|brake|steering|wheel speed sensor)\b/i.test(entry.title);
  const specializedCheck = safetySystem
    ? "Have a shop handle testing for this safety-critical system. Share any change in braking or steering response right away."
    : code.startsWith("U")
      ? "Note which modules reported communication faults, which failed to respond, and whether the issue followed a low battery or electrical work."
      : code.startsWith("C")
        ? "Note which chassis module reported the code and when the warning appears. Save any available module readings alongside the code."
        : code.startsWith("B")
          ? "Record which body function is affected and whether the fault is constant or intermittent."
          : "Compare the observed symptom and scan data with the test conditions for this powertrain monitor before choosing a part.";
  return {
    meaning: entry.title,
    explanation: entry.scope === "MAKE"
      ? "This is a make-specific community reference. Confirm it matches your scanner’s description and control module because definitions can vary by model and year."
      : "This is a generic scan-code description. The monitor result helps identify where to test, and the scan conditions help narrow down the cause.",
    nextChecks: [saveScan, specializedCheck, exact],
    source: entry.scope === "MAKE" ? makeSource : genericSource,
  };
}
