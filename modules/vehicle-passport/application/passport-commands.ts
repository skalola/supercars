import {
  vehicleAwardInputSchema,
  vehicleProfileInputSchema,
} from "@/lib/validation/passport-inputs";
import {
  createVehicleAward,
  saveVehicleProfile,
} from "../infrastructure/passport-repository";

export type UpdateVehicleProfileInput = {
  exteriorColor?: string;
  interiorColor?: string;
  currentMileage?: number | null;
  ownerNotes?: string;
};

export type AddVehicleAwardInput = {
  title: string;
  eventName?: string;
  awardDate?: string;
  description?: string;
};

export function updateVehiclePassportProfile(vehicleId: string, data: UpdateVehicleProfileInput) {
  return saveVehicleProfile(vehicleId, vehicleProfileInputSchema.parse(data));
}

export function addVehiclePassportAward(vehicleId: string, data: AddVehicleAwardInput) {
  const input = vehicleAwardInputSchema.parse(data);
  return createVehicleAward(vehicleId, {
    title: input.title,
    eventName: input.eventName,
    awardDate: input.awardDate ? new Date(input.awardDate) : null,
    description: input.description,
  });
}
