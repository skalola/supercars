import { z } from "zod";

export const PARTS_ENQUIRY_VERSION = "1.0";
export const PARTS_ASSISTANT_TASKS = ["FIND_PART", "CHECK_FITMENT", "CHECK_STOCK"] as const;
export type PartsAssistantTask = typeof PARTS_ASSISTANT_TASKS[number];

const reference = z.string().trim().min(1).max(160);
export const enquiryVehicleSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("VIN"), vin: z.string().trim().toUpperCase().regex(/^[A-HJ-NPR-Z0-9]{17}$/) }),
  z.strictObject({
    mode: z.literal("MODEL"),
    make: z.string().trim().min(1).max(100),
    model: z.string().trim().min(1).max(140),
    year: z.number().int().min(1886).max(2200).optional(),
    variant: z.string().trim().min(1).max(160).optional(),
  }),
]);

export const partsEnquirySchema = z.union([
  z.strictObject({ datasetRevisionId: reference, message: z.string().trim().min(1).max(1000), vehicle: enquiryVehicleSchema.optional(), solutionVersion: z.literal("1.0").optional(), task: z.enum(PARTS_ASSISTANT_TASKS).optional(), productReference: reference.optional(), configuration: z.string().trim().min(1).max(300).optional() }),
  z.strictObject({ conversationId: reference, replyToRunId: reference, message: z.string().trim().min(1).max(500), intent: z.literal("FOLLOW_UP").optional(), solutionVersion: z.literal("1.0").optional() }),
]);

export const partsEnquiryIdempotencyKeySchema = reference;
export type PartsEnquiry = z.infer<typeof partsEnquirySchema>;
