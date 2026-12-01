import type { ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import styles from "./mechanic-assistant.module.css";

export function MechanicAssessment({ guidance }: { guidance: ConsumerGuidance }) {
  return (
    <section className={styles.assessment} data-urgency={guidance.urgency} aria-label="Mechanic guidance">
      <h2>{guidance.title}</h2>
      <p>{guidance.detail}</p>
      {guidance.question && <p className={styles.question}>{guidance.question}</p>}
      {guidance.sources.length > 0 && <details className={styles.evidence}>
        <summary>Sources and references</summary>
        <ul>{guidance.sources.map(({ label, href }) => <li key={href}>
          <a href={href} target="_blank" rel="noreferrer">{label}</a>
        </li>)}</ul>
      </details>}
    </section>
  );
}
