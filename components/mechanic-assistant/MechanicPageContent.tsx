import Link from "next/link";
import type { CSSProperties } from "react";
import type { AssistantVehicle, AssistantMakeOption } from "@/components/vehicles/AssistantVehicleSelector";
import { MechanicConversation } from "./MechanicConversation";
import styles from "./mechanic-assistant.module.css";

export function MechanicPageContent({ vehicle, manufacturer }: {
  vehicle: AssistantVehicle | null;
  manufacturer?: { make: AssistantMakeOption; accent: string; unvalidatedSystems: readonly string[] };
}) {
  const make = manufacturer?.make;
  return (
    <main className={styles.page} style={manufacturer ? { "--mechanic-accent": manufacturer.accent } as CSSProperties : undefined}>
      <div className={styles.inner}>
        <Link href="/" className={styles.back}>{make ? `Back to ${make.name} models` : "Back to vehicle lookup"}</Link>
        <header className={styles.heading}>
          <h1>{make ? `${make.name} Mechanic Assistant` : "Mechanic Assistant"}</h1>
          <p>{make ? `Describe a symptom or browse parts for your ${make.name}.` : "Describe a symptom, work out what to check next, or find parts for your car."}</p>
        </header>
        {manufacturer && <details className={styles.coverage}>
          <summary>What this assistant covers</summary>
          <p>Symptom guidance and parts browsing are available. Vehicle-specific diagnostics are awaiting independent validation.</p>
          {manufacturer.unvalidatedSystems.length > 0 && <ul>{manufacturer.unvalidatedSystems.map((system) => <li key={system}>{system}</li>)}</ul>}
        </details>}
        <MechanicConversation key={vehicle?.mode === "MODEL" ? `${vehicle.model.id}:${vehicle.year ?? ""}` : make?.slug ?? "guest"}
          initialVehicle={vehicle} lockedMake={make} />
      </div>
    </main>
  );
}
