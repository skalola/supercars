import { isCurrentAdmin } from "@/lib/auth/current-user";
import {
  getPrivateGarageMembership,
  getPrivateVehicleAuthorityRecord,
} from "@/modules/vehicle-workspace/infrastructure/private-vehicle-state-repository";

export async function getPrivateVehicleState(
  vin: string,
  viewer: { userId: string; sessionRole?: string | null },
) {
  const vehicle = await getPrivateVehicleAuthorityRecord(vin);
  if (!vehicle) return null;

  const isAdmin = viewer.sessionRole === "ADMIN" && await isCurrentAdmin(viewer.userId);
  const isOwner = (vehicle.ownerId === viewer.userId && vehicle.status === "CLAIMED")
    || (isAdmin && vehicle.inventoryStatus === "ADMIN_TEST");
  const garageItem = await getPrivateGarageMembership(viewer.userId, vehicle.modelId);

  return { isOwner, isAdmin, saved: Boolean(garageItem) };
}
