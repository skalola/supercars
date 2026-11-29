import {
  completeMaintenanceInputSchema,
  serviceRecordInputSchema,
} from "@/lib/validation/passport-inputs";
import {
  createMaintenanceCompletion,
  createServiceHistoryRecord,
} from "../infrastructure/service-history-repository";

export type RecordVehicleServiceInput = {
  serviceDate: string;
  mileage?: number | null;
  shopName?: string;
  description?: string;
  cost?: number | null;
};

export type CompleteVehicleMaintenanceInput = {
  serviceName: string;
  serviceDate: string;
  mileage: number;
  shopName?: string;
  description?: string;
  cost?: number | null;
};

export function recordVehicleService(vehicleId: string, data: RecordVehicleServiceInput) {
  const input = serviceRecordInputSchema.parse(data);
  return createServiceHistoryRecord(vehicleId, {
    serviceDate: new Date(input.serviceDate),
    mileage: input.mileage,
    shopName: input.shopName,
    description: input.description,
    cost: input.cost,
  });
}

export function completeVehicleMaintenance(vehicleId: string, data: CompleteVehicleMaintenanceInput) {
  const input = completeMaintenanceInputSchema.parse(data);
  return createMaintenanceCompletion(vehicleId, {
    serviceDate: new Date(input.serviceDate),
    mileage: input.mileage,
    shopName: input.shopName,
    description: `[${input.serviceName}] ${input.description || ""}`.trim(),
    cost: input.cost,
  });
}
