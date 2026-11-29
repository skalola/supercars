import { vinClaimSchema } from "@/lib/validation/transaction-inputs";
import { findVehicleOwnershipRecord } from "../infrastructure/claimed-vehicle-owner-repository";

export async function requireClaimedVehicleOwner(userId: string, vin: string) {
  const validatedVin = vinClaimSchema.parse(vin);
  const vehicle = await findVehicleOwnershipRecord(validatedVin);

  if (!vehicle) throw new Error("Vehicle not found.");
  if (vehicle.ownerId !== userId || vehicle.status !== "CLAIMED") {
    throw new Error("Unauthorized: You do not own this claimed vehicle.");
  }

  return { userId, vehicleId: vehicle.id, vin: validatedVin };
}
