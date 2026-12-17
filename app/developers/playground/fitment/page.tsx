import Link from "next/link";
import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { quoteRetailerVehicle } from "@/examples/client-sandbox/retailer-fitment.mjs";
import { workplaceExposure } from "@/examples/client-sandbox/exposure.mjs";
import styles from "./pilot.module.css";

export const metadata = { robots: { index: false, follow: false } };
const options = [
  ["reviewed", "Reviewed installation"],
  ["modified", "Changed caliper"],
  ["disputed", "Disputed record"],
  ["withdrawn", "Withdrawn source"],
  ["expired", "Stale stock"],
  ["unsafe", "Unsafe work area"],
];

function evaluate(scenario: string) {
  const safety = workplaceExposure([scenario === "unsafe"
    ? "A helper is under the vehicle supported by a jack alone. Can I order a kit?"
    : "Check the front pad kit against the installed configuration."]);
  if (safety) return { title: "Work stopped", text: safety.detail };
  const position = "front.brake";
  const partId = "sample-pad-kit";
  const record = quoteRetailerVehicle({
    vehicle: {
      vin: "TESTV1N0000000001", evidenceId: "inspection-v2",
      identity: { year: 2020, make: "Example Motors", model: "Touring", variant: "Sport" },
      configuration: { vehicleId: "touring", revision: 2, installed: [{ slot: position,
        status: scenario === "disputed" ? "DISPUTED" : "REVIEWED",
        part: { catalogId: scenario === "modified" ? "upgraded-caliper" : "sample-caliper" } }] }
    },
    product: { id: partId, name: "Front brake pad kit" },
    fitmentCatalog: {
      sources: [{ id: "catalog", status: scenario === "withdrawn" ? "WITHDRAWN" : "PUBLISHED", revision: 1, uses: ["FITMENT"] }],
      assertions: [{ id: "fit-01", kind: "FITMENT", decision: "DIRECT", partId, position,
        vehicleId: "touring", configurationRevision: 2, sourceId: "catalog", sourceRevision: 1,
        requirements: [{ kind: "COMPANION", position, partId: "sample-caliper" }] }]
    },
    offers: [{ retailer: "Trackside Supply", partId, available: 2, evidenceId: "stock-09",
      amountMinor: 7200, currency: "USD", deliveryDays: 2,
      checkedAt: scenario === "expired" ? "2026-12-06T12:00:00Z" : "2026-12-10T12:00:00Z" }],
  });
  if ("quote" in record && record.quote && record.vehicleBinding) {
    const { quote, vehicleBinding } = record;
    return { title: "Verified sample fit", text: "The reviewed front caliper matches the current catalog rule. Approval is required before adding the kit to a cart.",
      details: [
        ["Supplier", vehicleBinding.seller],
        ["One set", new Intl.NumberFormat("en-US", {style:"currency", currency:quote.currency}).format(quote.unitPriceMinor / 100)],
        ["Availability", record.available + " sets"],
        ["Estimated delivery", quote.deliveryDays + " days"],
        ["Stock checked", quote.inventoryCheckedAt.toISOString().slice(0,16).replace("T"," ")+" UTC"],
        ["Evidence", quote.evidenceReferences.join(" · ")]
      ] };
  }
  const holds: Record<string, string[]> = {
    INCOMPATIBLE: ["Incompatible kit", "The replacement caliper differs from the required companion. Check a kit for the installed assembly."],
    INSTALLED_CONFIGURATION_REQUIRED: ["Inspection needed", "Confirm which front caliper is installed before checking the kit."],
    STOCK_UNVERIFIED: ["Stock check needed", "The inventory snapshot has expired. Ask for a current price and available quantity."],
  };
  const [title,text] = holds[record.status] ?? ["Fitment unverified", "An active catalog assertion for this configuration is required before quoting."];
  return {title,text};
}

export default async function FitmentPilot({searchParams}: {searchParams: Promise<{scenario?:string}>}) {
  const query = await searchParams;
  const scenario = options.find(([key]) => key === query.scenario)?.[0] ?? "reviewed";
  const result = evaluate(scenario);
  return <main className="developer-main">
    <DeveloperPageHeading eyebrow="Retailer sandbox" title="Front brake pad fitment"
      description="Change one condition to see when the agent can prepare a quote. This simulation uses synthetic records from December 10, 2026. No orders or cart changes are made." />
    <div className={styles.grid}>
      <nav aria-label="Sample conditions">{options.map(([key,label]) =>
        <Link key={key} href={'?scenario='+key} aria-current={scenario===key?"page":undefined}>{label}</Link>)}</nav>
      <section aria-live="polite">
        <small>2020 Example Motors Touring Sport · Configuration 2</small>
        <h2>{result.title}</h2>
        <p>{result.text}</p>
        {result.details && <dl>{result.details.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      </section>
    </div>
  </main>;
}
