import { sharedSensorFromReference } from "./sensor-reference";
import { shaftSpeedFromReference } from "./engineering-calculation";
import { rangeFromReference } from "./supplied-measurement-range";
import { loadedPathLimit } from "./loaded-path-limit";

export function referencedMeasurement(references: readonly string[], inquiry: string, followUp?: string) {
  if (references.length === 0) {
    // Drivers may describe the mapping and the readings as ordinary sentences.
    const boundary = inquiry.indexOf(". ");
    if (boundary > 0) {
      const reference = inquiry.slice(0, boundary);
      const observation = inquiry.slice(boundary + 2);
      return loadedPathLimit(reference, observation, followUp)
        ?? (followUp === undefined ? sharedSensorFromReference(reference, observation) : undefined);
    }
  }
  if (references.length !== 1 || !references[0]) return;
  const reference = references[0];
  const loaded = loadedPathLimit(reference, inquiry, followUp);
  if (loaded) return loaded;
  const range = rangeFromReference(reference, inquiry, followUp);
  if (followUp !== undefined || range) return range;
  return shaftSpeedFromReference(reference, inquiry) ?? sharedSensorFromReference(reference, inquiry);
}
