import { requireAdmin } from "@/lib/admin/auth";
import { getRecoveryUsageDiagnostics } from "@/lib/enterprise/recovery-usage-diagnostics";

export default async function AiUsagePage() {
  await requireAdmin();
  const { now, rows, rates, remaining } = await getRecoveryUsageDiagnostics();
  return <main className="developer-main">
    <h2>AI diagnostics</h2>
    <p>Remaining application capacity · {remaining.runs} daily runs · {remaining.daily} daily tokens · {remaining.minute} rolling-minute tokens</p>
    <p>Admin token pool remaining · {remaining.admin}</p>
    {rates?.providerRateLimit && <details><summary>Provider limits · {Math.floor((now.getTime() - (rates.completedAt ?? rates.createdAt).getTime()) / 1000)}s old</summary>
      <ul>{Object.entries(rates.providerRateLimit).filter(([key]) => key.startsWith("x-ratelimit-")).map(([key, value]) => <li key={key}>{key} · {String(value)}</li>)}</ul>
    </details>}
    <h3>Recent execution</h3>
    <div style={{ overflowX: "auto" }}><table>
      <thead><tr>{["Time (UTC)", "Status", "Provider calls", "Input", "Output", "Reserved", "Reported", "Charged", "Latency", "Block reason"].map((header) => <th scope="col" key={header}>{header}</th>)}</tr></thead>
      <tbody>{rows.slice(0, 30).map((row) => {
        const metadata = row.providerRateLimit;
        const planned = metadata && typeof metadata === "object" && !Array.isArray(metadata) ? metadata.applicationReservedTokens : null;
        return <tr key={row.id}><td>{row.createdAt.toISOString().slice(11, 19)}</td><td>{row.status}</td>
          <td>{row.providerRequests}</td><td>{row.promptTokens ?? "—"}</td><td>{row.completionTokens ?? "—"}</td><td>{typeof planned === "number" ? planned : "—"}</td>
          <td>{row.totalTokens ?? "—"}</td><td>{row.reservedTokens}</td><td>{row.durationMs === null ? "—" : `${row.durationMs} ms`}</td>
          <td>{row.lastErrorCode ?? "—"} {row.retryAt?.toISOString()}</td></tr>;
      })}</tbody>
    </table></div>
  </main>;
}
