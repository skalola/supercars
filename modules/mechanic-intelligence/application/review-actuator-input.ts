import { z } from "zod";
import { actuatorCapture, assessActuatorCapture } from "../domain/actuator-capture";
import { reviewActuatorNote } from "../domain/actuator-note";

export const captureReview = z.strictObject({ mode: z.literal("ACTUATOR_CAPTURE"), capture: actuatorCapture });
export const noteReview = z.strictObject({ mode: z.literal("ACTUATOR_NOTE"), note: z.string().trim().min(1).max(600) });
export const actuatorReview = z.discriminatedUnion("mode", [captureReview, noteReview]);

export function reviewActuatorInput(input: z.infer<typeof actuatorReview>) {
  return { mode: input.mode, providerRequests: 0, result: input.mode === "ACTUATOR_CAPTURE"
    ? assessActuatorCapture(input.capture) : reviewActuatorNote(input.note) };
}
