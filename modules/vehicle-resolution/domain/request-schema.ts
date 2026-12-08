import { z } from "zod";

// Public resolution accepts imperfect identifiers so the resolver can explain ambiguity or invalidity.
export const vehicleResolutionRequestSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("VIN"), vin: z.string().trim().min(1).max(32) }),
  z.strictObject({
    mode: z.literal("MODEL"),
    make: z.string().trim().min(1).max(100),
    model: z.string().trim().min(1).max(140),
    year: z.number().int().min(1886).max(2200).optional(),
    variant: z.string().trim().max(140).optional(),
  }),
]);
