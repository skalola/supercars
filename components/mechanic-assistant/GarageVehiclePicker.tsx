"use client";

import { useState } from "react";
import Link from "next/link";
import { usePrivateViewer } from "@/components/site/use-private-viewer";
import type { AssistantVehicle } from "@/components/vehicles/AssistantVehicleSelector";
import type { PartsGarageCarRow } from "@/components/parts/storefront/types";
import styles from "./mechanic-assistant.module.css";

export function GarageVehiclePicker({ onChoose }: { onChoose: (vehicle: AssistantVehicle, userId: string) => void }) {
  const [open, setOpen] = useState(false);
  const { data, userId, refresh } = usePrivateViewer<{ garageCars: PartsGarageCarRow[] }>(open ? "/api/account/garage-cars" : null);

  return <div className={styles.garage}>
    {!open ? <button type="button" className={styles.secondary} onClick={() => setOpen(true)}>Choose from Garage</button>
      : !userId ? <Link className={styles.secondary} href="/login?returnTo=%2Fmechanic">Sign in to use Garage</Link>
      : !data ? <button type="button" className={styles.secondary} onClick={refresh}>Refresh Garage vehicles</button>
      : data.garageCars.length ? <label className={styles.garageSelect}><span>Garage vehicle</span>
        <select value="" onChange={({ target }) => {
          const car = data.garageCars.find(({ id }) => id === target.value);
          if (!car?.makeName || !car.modelName) return;
          onChoose({
            mode: "MODEL", make: { id: car.makeId, name: car.makeName, slug: car.makeSlug },
            model: { id: car.modelId, name: car.modelName, slug: car.modelSlug },
            year: car.exactOwnedVehicle ? car.year ?? undefined : undefined, variant: car.variant ?? undefined,
          }, userId);
        }}>
          <option value="">Select a vehicle</option>
          {data.garageCars.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      : <p role="status">Your Garage is empty. <Link href="/garage">Open Garage</Link></p>}
  </div>;
}
