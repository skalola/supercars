import Link from "next/link";
import { agentBillingPath } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { formatAgentBillingDate, type getAgentUsage } from "@/lib/enterprise/agent-billing";
import { currentPartsBillingMonth } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";
import { DailyUsageChart } from "./DailyUsageChart";
import styles from "./BillingDashboard.module.css";

const tokens = new Intl.NumberFormat("en-US");
const dateRange = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function BillingUsage({ usage }: { usage: Awaited<ReturnType<typeof getAgentUsage>> }) {
  const lastDay = new Date(usage.end.getTime() - 1);
  const totals = [
    ["Total tokens", usage.total],
    ["Input tokens", usage.input],
    ["Output tokens", usage.output],
    ["Billable tokens", usage.billed],
  ] as const;

  return <section className={styles.view} aria-labelledby="usage-heading">
    <div className={styles.sectionHeading}>
      <div>
        <h2 id="usage-heading">Token usage</h2>
        <p className={styles.muted}>{dateRange.formatRange(usage.start, lastDay)} (UTC)</p>
      </div>
      <form className={styles.periodFilter} method="get">
        <label htmlFor="usage-month" className={styles.visuallyHidden}>Usage month (UTC)</label>
        <input id="usage-month" type="month" name="month" defaultValue={usage.month ?? currentPartsBillingMonth()} max={currentPartsBillingMonth()} required />
        <button className={styles.outline} data-cta="billing_view_month">View month</button>
        {usage.month && <Link className={styles.textLink} href={agentBillingPath()} data-cta="billing_current_period">Current period</Link>}
      </form>
    </div>

    <div className={styles.usagePanel}>
      <dl className={styles.metrics}>
        {totals.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{tokens.format(value)}</dd></div>)}
      </dl>
      {usage.runs.length ? <>
        <DailyUsageChart days={usage.runs} firstDay={usage.start.toISOString().slice(0, 10)} lastDay={lastDay.toISOString().slice(0, 10)} />
        <details className={styles.breakdown}>
          <summary>View daily breakdown</summary>
          <div className={styles.tableOverflow}>
            <table>
              <caption className={styles.visuallyHidden}>Daily token usage (UTC)</caption>
              <thead><tr><th scope="col">Date</th><th scope="col">Input</th><th scope="col">Output</th><th scope="col">Total</th></tr></thead>
              <tbody>{usage.runs.map((day) => <tr key={day.day}>
                <th scope="row"><time dateTime={day.day}>{formatAgentBillingDate(new Date(day.day + "T00:00:00Z"))}</time></th>
                <td>{tokens.format(day.input)}</td><td>{tokens.format(day.output)}</td><td>{tokens.format(day.total)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </details>
      </> : <p className={styles.emptyUsage}>No tokens recorded for this period.</p>}
    </div>
    <p className={styles.detail}>Total tokens include successful personal assistant activity. Billable tokens show eligible workspace usage reported to Stripe.</p>
  </section>;
}
