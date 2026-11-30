import { explicitProductConfiguration } from "./adviser-intent";

export const AUTOMOTIVE_DEMO_SOURCE = "SupercarDash synthetic Ferrari demonstration v1";
export const automotiveDemoPrompts = [
  "What front brake pads fit a 2014 Ferrari 458 Italia?",
  "Does DEMO-458-PAD-A fit a 2014 Ferrari 458 Italia?",
  "Does DEMO-458-PAD-A fit a 2018 Ferrari 488 GTB?",
  "Do you have four of DEMO-488-FILTER in stock?",
  "Compare front brake pads for a 2014 Ferrari 458 Italia with demonstration brake package A.",
  "Does DEMO-488-FILTER fit a 2018 Ferrari 488 GTB?",
] as const;

export function automotiveDemoRecords(now: Date) {
  const application = (productReference: string, model: string, year: number, component: string, requiredConfiguration?: string, productType?: "OEM example" | "Aftermarket example") => ({
    kind: "APPLICATION", externalId: `${productReference}-application`, productReference, make: "Ferrari", model,
    yearStart: year, yearEnd: year, component, requiredConfiguration, productType, evidenceReference: `synthetic-${productReference.toLowerCase()}`,
  });
  const inventory = (productReference: string, availableQuantity: number, unitsPerPackage: number, unitPriceMinor: number, stale = false) => ({
    kind: "INVENTORY", externalId: `${productReference}-inventory`, productReference, availableQuantity, unitsPerPackage,
    unitPriceMinor, currency: "USD", checkedAt: new Date(now.getTime() - (stale ? 48 * 3_600_000 : 0)).toISOString(),
  });
  return [
    application("DEMO-458-PAD-A", "458 Italia", 2014, "front brake pads", "demonstration brake package A", "OEM example"),
    application("DEMO-458-PAD-B", "458 Italia", 2014, "front brake pads", "demonstration brake package A", "Aftermarket example"),
    application("DEMO-488-PAD", "488 GTB", 2018, "front brake pads", "demonstration brake package B"),
    application("DEMO-488-FILTER", "488 GTB", 2018, "engine air filter"),
    application("DEMO-458-PLUG", "458 Italia", 2014, "spark plug"),
    inventory("DEMO-458-PAD-A", 3, 2, 19500),
    inventory("DEMO-458-PAD-B", 5, 2, 14900),
    inventory("DEMO-488-FILTER", 4, 2, 6500),
    inventory("DEMO-458-PLUG", 2, 4, 8400, true),
  ];
}

export function findDemoApplications(message: string, records: readonly unknown[], vehicle: { make?: string; model?: string; year?: number }, confirmedConfiguration?: string) {
  const clean = message.toLowerCase();
  const { year } = vehicle;
  if (!year) return null;
  const applications = records.filter((record): record is {
    kind: "APPLICATION"; make: string; model: string; yearStart: number; yearEnd: number; component: string;
    productReference: string; productType?: string; requiredConfiguration?: string; evidenceReference: string;
  } => Boolean(record && typeof record === "object" && "kind" in record && record.kind === "APPLICATION"
    && "component" in record && typeof record.component === "string" && clean.includes(record.component.toLowerCase())
    && "make" in record && record.make === vehicle.make && "model" in record && record.model === vehicle.model
    && "yearStart" in record && "yearEnd" in record && Number(record.yearStart) <= year && Number(record.yearEnd) >= year));
  if (!applications.length) return null;
  const eligible = applications.filter((row) => !row.requiredConfiguration || confirmedConfiguration === row.requiredConfiguration
    || (!/\b(?:no|not|without|uncertain|unknown)\b/i.test(message) && Boolean(explicitProductConfiguration(message, [row], row.productReference))));
  const visible = eligible.length ? eligible : applications;
  const conditions = [...new Set(applications.flatMap(({ requiredConfiguration }) => requiredConfiguration ? [requiredConfiguration] : []))];
  return {
    summary: !eligible.length ? "The demo catalog lists these candidates. Confirm the configuration before treating them as compatible."
      : "These demonstration applications match the supplied vehicle and configuration.",
    cases: [{ status: eligible.length ? null : "NEEDS_CLARIFICATION", evidenceReferences: visible.map(({ evidenceReference }) => evidenceReference),
      questions: eligible.length ? [] : conditions.length === 1 ? [`Can the customer confirm this configuration: ${conditions[0]}?`] : ["Which of the listed configurations does the vehicle have?"], reasons: [] }],
    qualification: { applications: visible.map(({ productReference, productType, requiredConfiguration, evidenceReference }) => ({ productReference, productType, requiredConfiguration, evidenceReference })) },
  };
}
