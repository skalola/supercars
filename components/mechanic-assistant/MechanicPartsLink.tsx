import Link from "next/link";
import type { AssistantVehicle } from "@/components/vehicles/AssistantVehicleSelector";
import styles from "./mechanic-assistant.module.css";

export function MechanicPartsLink({ vehicle, makeSlug }: { vehicle: AssistantVehicle | null; makeSlug?: string }) {
  const make = makeSlug ?? (vehicle?.mode === "MODEL" ? vehicle.make.slug : vehicle?.identity.makeSlug);
  const model = vehicle?.mode === "MODEL" ? vehicle.model.slug : vehicle?.identity.modelSlug;
  const query = make && model ? new URLSearchParams({ make, model }) : new URLSearchParams({ ...(make ? { make } : {}), selectVehicle: "1" });
  return <Link className={styles.secondary} href={`/parts?${query}`}>
    Browse parts
  </Link>;
}
