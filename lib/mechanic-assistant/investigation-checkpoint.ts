import { z } from "zod";
import { CONSUMER_GUIDANCE_LIMIT } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { INVESTIGATION_REPORT_LIMIT } from "@/modules/mechanic-intelligence/domain/investigation-state";

export const INVESTIGATION_CHECKPOINT_KEY = "supercar-dash:mechanic-investigation-v1";
const lifetimeMs = 24 * 60 * 60 * 1_000;
const identifierPattern = /\b[a-hj-npr-z0-9]{17}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|(?<!\w)(?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}(?!\w)/gi;
const fields = {
  viewer: z.string().min(1).max(128).nullable(),
  vehicleScope: z.string().min(1).max(800),
  savedAt: z.number().int().nonnegative(),
};
const observation = z.string().trim().min(1).max(CONSUMER_GUIDANCE_LIMIT);
const currentCheckpointSchema = z.strictObject({ ...fields, version: z.literal(2), observations: z.array(observation).min(1).max(INVESTIGATION_REPORT_LIMIT) });
const checkpointSchema = z.discriminatedUnion("version", [
  z.strictObject({ ...fields, version: z.literal(1), observations: z.array(observation).min(1).max(5) }),
  currentCheckpointSchema,
]);

export type InvestigationCheckpoint = z.infer<typeof checkpointSchema>;

export function makeInvestigationCheckpoint(input: Pick<InvestigationCheckpoint, "viewer" | "vehicleScope" | "observations">, now = Date.now()) {
  const observations = input.observations.map((text) => text.replace(identifierPattern, "").trim());
  const parsed = currentCheckpointSchema.safeParse({ ...input, observations, version: 2, savedAt: now });
  return parsed.success ? parsed.data : undefined;
}

export function readInvestigationCheckpoint(storage: Storage, now = Date.now()) {
  try {
    const raw = storage.getItem(INVESTIGATION_CHECKPOINT_KEY);
    if (!raw) return undefined;
    const parsed = raw.length < 16_000 ? checkpointSchema.safeParse(JSON.parse(raw)) : undefined;
    if (parsed?.success && parsed.data.savedAt <= now && now - parsed.data.savedAt < lifetimeMs) return parsed.data;
    storage.removeItem(INVESTIGATION_CHECKPOINT_KEY);
  } catch {
    removeInvestigationCheckpoint(storage);
  }
}

export function writeInvestigationCheckpoint(storage: Storage, checkpoint: InvestigationCheckpoint) {
  storage.setItem(INVESTIGATION_CHECKPOINT_KEY, JSON.stringify(checkpoint));
}

export function removeInvestigationCheckpoint(storage: Storage) {
  try { storage.removeItem(INVESTIGATION_CHECKPOINT_KEY); } catch { /* Optional browser storage. */ }
}
