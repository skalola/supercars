import { z } from "zod";

export const PARTS_ENQUIRY_VERSION = "1.0";

const reference = z.string().trim().min(1).max(160);
const vehicle = z.discriminatedUnion("mode", [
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
  z.strictObject({ datasetRevisionId: reference, message: z.string().trim().min(1).max(1000), vehicle }),
  z.strictObject({ conversationId: reference, replyToRunId: reference, message: z.string().trim().min(1).max(500) }),
]);

export const partsEnquiryIdempotencyKeySchema = reference;
export type PartsEnquiry = z.infer<typeof partsEnquirySchema>;
