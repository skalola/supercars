import type { readPartsShadowReport } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";
import styles from "./PartsBilling.module.css";

type Report = Awaited<ReturnType<typeof readPartsShadowReport>>;
const meterLabels = { input: "AI input tokens", output: "AI output tokens", deterministic: "Deterministic inquiries" };
const countFormat = new Intl.NumberFormat("en-US");
const currencyFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function PartsBillingSummary({ report }: { report: Pick<Report, "statement" | "recorded" | "waivedRuns" | "unsupportedRates"> }) {
  const { statement } = report;
  if (!statement) return (
    <section className={styles.panel} aria-label="Draft statement">
      <p>{report.unsupportedRates ? "This period contains an unsupported rate version. Review the ledger before calculating totals." : "No shadow usage was recorded for this month."}</p>
    </section>
  );
  const count = (status: string) => report.recorded.find(({ disposition }) => disposition === status)?.runs ?? 0;

  return (
    <>
      <section className={styles.panel} aria-labelledby="billing-meters">
        <h2 id="billing-meters">Usage and included allowances</h2>
        <ul className={styles.meters}>
          {statement.lines.map((line) => (
            <li key={line.meter}>
              <h3>{meterLabels[line.meter]}</h3>
              <strong>{countFormat.format(BigInt(line.units))} used</strong>
              <span>{countFormat.format(line.included)} included · {countFormat.format(BigInt(line.overage))} above allowance</span>
            </li>
          ))}
        </ul>
        <dl className={styles.totals}>
          <div><dt>Unknown token usage</dt><dd>{count("UNKNOWN_USAGE")}</dd></div>
          <div><dt>Failed, cancelled or interrupted</dt><dd>{count("WAIVED")}</dd></div>
          <div><dt>Operator waivers</dt><dd>{report.waivedRuns}</dd></div>
        </dl>
      </section>
      <section className={styles.panel} aria-labelledby="billing-preview">
        <h2 id="billing-preview">Draft invoice preview</h2>
        <p className={styles.muted}>Illustrative USD pricing · {statement.rateVersion}</p>
        <dl className={styles.totals}>
          <div><dt>Monthly license</dt><dd>{usd(statement.licenseCents)}</dd></div>
          {statement.setupCents > 0 && <div><dt>One-time setup</dt><dd>{usd(statement.setupCents)}</dd></div>}
          {statement.lines.map((line) => <div key={line.meter}><dt>{meterLabels[line.meter]} overage</dt><dd>{usd(line.cents)}</dd></div>)}
          <div className={styles.subtotal}><dt>Draft subtotal</dt><dd>{usd(statement.subtotalCents)}</dd></div>
          <div><dt>Illustrative overage cap</dt><dd>{usd(statement.overageCeilingCents)}</dd></div>
          <div><dt>Remaining under draft cap</dt><dd>{usd(statement.remainingOverageCents)}</dd></div>
        </dl>
        {statement.exceedsIllustrativeCeiling && <p className={styles.notice}>The draft overage exceeds the illustrative cap.</p>}
      </section>
    </>
  );
}

function usd(cents: string | number) {
  return currencyFormat.format(Number(cents) / 100);
}
