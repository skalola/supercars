import Link from "next/link";
import { MechanicConversation } from "@/components/mechanic-assistant/MechanicConversation";
import styles from "@/components/mechanic-assistant/mechanic-assistant.module.css";
import type { AssistantVehicle } from "@/components/vehicles/AssistantVehicleSelector";
import { getCatalogVehicleModelDetails } from "@/lib/makes/catalog";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata = buildPublicMetadata({
  title: "Mechanic Assistant",
  description: "Describe a car symptom, get a next step, and browse parts for your vehicle.",
  path: "/mechanic",
});

export default async function MechanicPage({ searchParams }: { searchParams: Promise<{ modelId?: string; year?: string }> }) {
  const { modelId, year } = await searchParams;
  let vehicle: AssistantVehicle | null = null;
  if (typeof modelId === "string" && /^[a-z0-9_-]{1,80}$/i.test(modelId)) {
    const model = await getCatalogVehicleModelDetails(modelId);
    const modelYear = typeof year === "string" && /^\d{4}$/.test(year) ? Number(year) : 0;
    if (model) vehicle = {
      mode: "MODEL", make: model.make, model: { id: model.id, name: model.name, slug: model.slug },
      year: modelYear >= 1886 && modelYear <= new Date().getFullYear() + 1 ? modelYear : undefined,
    };
  }

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <Link href="/" className={styles.back}>Back to vehicle lookup</Link>
        <header className={styles.heading}>
          <h1>Mechanic Assistant</h1>
          <p>Describe a symptom, work out what to check next, or find parts for your car.</p>
        </header>
        <MechanicConversation key={vehicle?.mode === "MODEL" ? `${vehicle.model.id}:${vehicle.year ?? ""}` : "guest"} initialVehicle={vehicle} />
      </div>
    </main>
  );
}
