"use client";

import { useSearchParams } from "next/navigation";

export function VehicleStatusAlert() {
  const success = useSearchParams().get("success");
  if (success !== "listed" && success !== "removed") return null;
  return (
    <div className="vehicle-intelligence-alert">
      {success === "listed" ? "Vehicle successfully listed for sale." : "Listing removed successfully."}
    </div>
  );
}
