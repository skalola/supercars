import type { ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import type { DiagnosticBulletinLink } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";
import { useId, type ReactNode } from "react";
import { AgentReply } from "@/components/agent-experience/AgentReply";
import styles from "./mechanic-assistant.module.css";

const detailList = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

export function MechanicAssessment({ guidance, children }: { guidance: ConsumerGuidance; children?: ReactNode }) {
  const sectionId = useId();
  const bulletinsByMissingDetails = new Map<string, DiagnosticBulletinLink[]>();
  for (const reference of guidance.vehicleReferences ?? []) {
    const details = detailList.format(reference.missingDetails);
    const group = bulletinsByMissingDetails.get(details);
    if (group) group.push(reference);
    else bulletinsByMissingDetails.set(details, [reference]);
  }
  return (
    <section className={styles.assessment} data-urgency={guidance.urgency} aria-label="Mechanic guidance">
      <h2>{guidance.title}</h2>
      <AgentReply reply={{ text: guidance.detail }} />
      {Boolean(guidance.nextChecks?.length) && <div className={styles.answerSection}>
        <p id={`${sectionId}-checks`} className={styles.answerLabel}>What to check next</p>
        <ol className={styles.checks} aria-labelledby={`${sectionId}-checks`}>
          {guidance.nextChecks?.map((check) => <li key={check}>{check}</li>)}
        </ol>
      </div>}
      {Boolean(guidance.repairPaths?.length) && <div className={styles.answerSection}>
        <p className={styles.answerLabel}>If testing confirms the cause</p>
        {guidance.repairPaths?.map((path) => <p key={path}>{path}</p>)}
      </div>}
      {guidance.question && <p className={styles.question}>{guidance.question}</p>}
      {Boolean(guidance.otherCodes?.length) && <div className={styles.answerSection}>
        <p id={`${sectionId}-codes`} className={styles.answerLabel}>Other reported codes</p>
        <ul className={styles.checks} aria-labelledby={`${sectionId}-codes`}>
          {guidance.otherCodes?.map((code) => <li key={code}>{code}</li>)}
        </ul>
      </div>}
      {Array.from(bulletinsByMissingDetails, ([details, references]) => <div className={`${styles.evidence} ${styles.bulletins}`} key={details}>
        {details && <p>Possible match. Confirm the {details}.</p>}
        {references.map(({ label, href, applicability }) => <div key={href}>
          <a href={href} target="_blank" rel="noreferrer">{label}</a>
          <p>{applicability}</p>
        </div>)}
      </div>)}
      {children}
      {guidance.sources.length > 0 && <details className={styles.evidence}>
        <summary>Sources and references</summary>
        <ul>{guidance.sources.map(({ label, href }) => <li key={href}>
          <a href={href} target="_blank" rel="noreferrer">{label}</a>
        </li>)}</ul>
      </details>}
    </section>
  );
}
