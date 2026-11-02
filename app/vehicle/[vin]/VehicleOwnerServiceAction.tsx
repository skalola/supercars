"use client";

import AddServiceRecordButton from "./AddServiceRecordButton";
import { useVehicleUserState } from "@/components/garage/VehicleUserState";

export function VehicleOwnerServiceAction({ vin }: { vin: string }) {
  const { isOwner } = useVehicleUserState();
  return isOwner ? <AddServiceRecordButton vin={vin} /> : null;
}
