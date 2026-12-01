import Link from "next/link";
import type { AssistantVehicle } from "@/components/vehicles/AssistantVehicleSelector";
import styles from "./mechanic-assistant.module.css";

export function MechanicPartsLink({ vehicle }: { vehicle: AssistantVehicle | null }) {
  const make = vehicle?.mode === "MODEL" ? vehicle.make.slug : vehicle?.identity.makeSlug;
  const model = vehicle?.mode === "MODEL" ? vehicle.model.slug : vehicle?.identity.modelSlug;
  const query = make && model ? new URLSearchParams({ make, model }) : null;
  return <Link className={styles.secondary} href={query ? `/parts?${query}` : "/parts?selectVehicle=1"}>
    Browse parts
  </Link>;
}
