import styles from "./AIUsageDashboard.module.css";

type Execution = {
  id: string; createdAt: Date; completedAt: Date | null; status: string; providerRequests: number;
  promptTokens: number | null; completionTokens: number | null; totalTokens: number | null; reservedTokens: number;
  durationMs: number | null; lastErrorCode: string | null; retryAt: Date | null; providerRateLimit: unknown;
};
type Dashboard = {
  now: Date; rows: Execution[]; rates?: Execution;
  remaining: { runs: number; daily: number; minute: number; admin: number };
};

const names: Record<string, string> = { COMPLETED: "Completed", FAILED: "Failed", RUNNING: "Running", CANCEL_REQUESTED: "Cancellation requested", CANCELLED: "Cancelled" };
const count = (value: number | null) => value === null ? "Unavailable" : value.toLocaleString("en-US");
const text = (value: string) => value.toLowerCase().replaceAll("_", " ");

function fields(value: unknown) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? Object.entries(value) : [];
}

export function AIUsageDashboard({ now, rows, rates, remaining }: Dashboard) {
  const capacity = [
    ["Daily runs", remaining.runs], ["Daily tokens", remaining.daily],
    ["Rolling-minute tokens", remaining.minute], ["Admin daily tokens", remaining.admin],
  ] as const;
  const headers = fields(rates?.providerRateLimit).filter(([key]) => key.startsWith("x-ratelimit-"));

  return <section className={styles.content} aria-labelledby="ai-diagnostics-title">
    <header>
      <h2 id="ai-diagnostics-title">AI diagnostics</h2>
      <p>Provider execution and quota usage.</p>
    </header>
    <section aria-labelledby="ai-capacity-title">
      <h3 id="ai-capacity-title">Remaining capacity</h3>
      <dl className={styles.capacity}>{capacity.map(([label, value]) => <div key={label}>
        <dt>{label}</dt><dd>{count(value)}</dd>
      </div>)}</dl>
    </section>
    <section aria-labelledby="ai-activity-title">
      <div className={styles.sectionHeading}><h3 id="ai-activity-title">Recent executions</h3><span>UTC · Latest {rows.slice(0, 30).length}</span></div>
      {rows.length === 0 ? <p>No provider executions recorded today.</p> : <ol className={styles.activity}>
        {rows.slice(0, 30).map((row) => {
          const planned = fields(row.providerRateLimit).find(([key]) => key === "applicationReservedTokens")?.[1];
          return <li key={row.id}><details>
            <summary>
              <time dateTime={row.createdAt.toISOString()}>{row.createdAt.toISOString().slice(11, 19)}</time>
              <strong>{names[row.status] ?? text(row.status)}</strong>
              <span>{row.totalTokens === null ? "Usage unavailable" : `${count(row.totalTokens)} tokens`}</span>
              <span>{row.durationMs === null ? "Latency unavailable" : `${count(row.durationMs)} ms`}</span>
            </summary>
            {row.lastErrorCode && <p className={styles.reason}>Reason: {text(row.lastErrorCode)}{row.retryAt && <> · Retry after <time dateTime={row.retryAt.toISOString()}>{row.retryAt.toISOString()}</time></>}</p>}
            <dl className={styles.metrics}>{([
              ["Provider calls", row.providerRequests], ["Input tokens", row.promptTokens], ["Output tokens", row.completionTokens],
              ["Reserved tokens", typeof planned === "number" ? planned : null], ["Reported tokens", row.totalTokens], ["Quota tokens charged", row.reservedTokens],
            ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{count(value)}</dd></div>)}</dl>
          </details></li>;
        })}
      </ol>}
    </section>
    {headers.length > 0 && rates && <details className={styles.provider}>
      <summary>Provider limits · {Math.max(0, Math.floor((now.getTime() - (rates.completedAt ?? rates.createdAt).getTime()) / 1000))}s old</summary>
      <dl className={styles.metrics}>{headers.map(([key, value]) => <div key={key}>
        <dt>{key.replace(/^x-ratelimit-/, "").replaceAll("-", " ")}</dt><dd>{String(value)}</dd>
      </div>)}</dl>
    </details>}
  </section>;
}
