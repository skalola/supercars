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
        {make && <Link href="/" className={styles.back}>{`Back to ${make.name} models`}</Link>}
        <header className={styles.heading}>
          <h1>{make ? `${make.name} Mechanic Assistant` : "Mechanic Assistant"}</h1>
        </header>
        {manufacturer && <details className={styles.coverage}>
          <summary>What this assistant covers</summary>
          <p>Symptom guidance and parts browsing are available. Vehicle-specific diagnostics are awaiting independent validation.</p>
          {manufacturer.unvalidatedSystems.length > 0 && <ul>{manufacturer.unvalidatedSystems.map((system) => <li key={system}>{system}</li>)}</ul>}
        </details>}
        <MechanicConversation key={vehicle?.mode === "MODEL" ? `${vehicle.model.id}:${vehicle.year ?? ""}` : make?.slug ?? "guest"}
          initialVehicle={vehicle} lockedMake={make} reasoningEnabled={!make && Boolean(process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID?.trim() && process.env.GROQ_API_KEY?.trim())} />
      </div>
    </main>
  );
}
