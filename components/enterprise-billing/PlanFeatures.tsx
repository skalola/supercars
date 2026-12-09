import styles from "./PartsBilling.module.css";

export function PlanFeatures({ items }: { items: readonly string[] }) {
  return <ul className={styles.planFeatures} role="list">
    {items.map((item) => <li key={item}><span aria-hidden="true">✓</span>{item}</li>)}
  </ul>;
}
