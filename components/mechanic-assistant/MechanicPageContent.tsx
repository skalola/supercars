import Link from "next/link";
import type { CSSProperties } from "react";
import type { AssistantVehicle, AssistantMakeOption } from "@/components/vehicles/AssistantVehicleSelector";
import { MechanicConversation } from "./MechanicConversation";
import { WorkspaceRail } from "@/components/agent-workspace/WorkspaceRail";
import styles from "./mechanic-assistant.module.css";

export function MechanicPageContent({ vehicle, manufacturer }: {
  vehicle: AssistantVehicle | null;
  manufacturer?: { make: AssistantMakeOption; accent: string; unvalidatedSystems: readonly string[] };
}) {
  const make = manufacturer?.make;
  if (!manufacturer) return <div className="agent-frame agent-frame-consumer">
    <WorkspaceRail id="mechanic-menu-panel" title="Mechanic Assistant">
      <nav className="agent-rail-links" aria-label="Owner workspace">
        <Link href="/mechanic" aria-current="page">Mechanic Assistant</Link>
        <span className="agent-rail-label">My vehicles</span>
        <Link href="/garage">My Garage</Link>
        <Link href="/parts">Parts catalog</Link>
      </nav>
    </WorkspaceRail>
    <div className="agent-frame-content">
      <main className="mechanic-agent-workspace">
        <h1 className="sr-only">Mechanic Assistant</h1>
        <MechanicConversation key={vehicle?.mode === "MODEL" ? `${vehicle.model.id}:${vehicle.year ?? ""}` : "guest"} initialVehicle={vehicle} fullHeight
          reasoningEnabled={Boolean(process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID?.trim() && process.env.GROQ_API_KEY?.trim())} />
      </main>
    </div>
  </div>;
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
          initialVehicle={vehicle} lockedMake={make} />
      </div>
    </main>
  );
}
