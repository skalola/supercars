import type { readPartsShadowReport } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";
import type { ReactNode } from "react";
import styles from "./PartsBilling.module.css";

type Entry = Awaited<ReturnType<typeof readPartsShadowReport>>["entries"][number];
const dispositions: Record<string, string> = {
  MEASURED: "Measured AI usage",
  DETERMINISTIC: "Deterministic inquiry",
  UNKNOWN_USAGE: "Unknown token usage",
  WAIVED: "Waived at settlement",
};
const utc = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function PartsBillingEntries({ entries, title, controls, renderWaiver }: {
  entries: Entry[];
  title: string;
  controls: ReactNode;
  renderWaiver: (runId: string) => ReactNode;
}) {
  return (
    <section className={styles.panel} id="settlements" aria-labelledby="settlements-title">
      <h2 id="settlements-title">{title}</h2>
      {controls}
      {entries.length === 0 && <p className={styles.muted}>No settlements match these filters.</p>}
      {entries.length > 0 && (
        <ul className={styles.entries}>
          {entries.map((entry) => (
            <li key={entry.runId}>
              <h3>{dispositions[entry.disposition] ?? entry.disposition}{entry.waiver && " · Operator waiver"}</h3>
              <code className={styles.entryId}>{entry.runId}</code>
              <div className={styles.entryMeta}>
                <time dateTime={entry.completedAt.toISOString()}>{utc.format(entry.completedAt)} UTC</time>
                <span>{entry.inputTokens} input · {entry.outputTokens} output · {entry.deterministicTurns} deterministic</span>
              </div>
              <details>
                <summary>Settlement details</summary>
                <p className={styles.entryId}>Credential {entry.credentialId} · {entry.rateVersion}</p>
                {entry.waiver && <p className={styles.entryId}>Waiver by {entry.waiver.operator} on {utc.format(entry.waiver.recordedAt)} UTC. {entry.waiver.reason}</p>}
                {!entry.waiver && (entry.disposition === "MEASURED" || entry.disposition === "DETERMINISTIC") && renderWaiver(entry.runId)}
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
