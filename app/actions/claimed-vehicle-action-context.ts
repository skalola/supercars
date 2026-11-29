import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { requireClaimedVehicleOwner } from "@/modules/ownership/application/require-claimed-vehicle-owner";

export async function requireClaimedVehicleActionContext(vin: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error("Unauthorized: Please sign in.");
  }

  return requireClaimedVehicleOwner(userId, vin);
}

export function revalidateClaimedVehiclePaths(vin: string) {
  try {
    revalidatePath(`/vehicle/${vin}`);
    revalidatePath(`/vehicle/${vin}/edit`);
    revalidatePath("/garage");
  } catch {
    // Ignore in non-HTTP-request scope.
  }
}
