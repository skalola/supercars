import { createHash } from "node:crypto";
import { originalMeasurement, type engineeringObservationState } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import { measurementSample } from "@/modules/mechanic-intelligence/domain/measurement-sample";

/** q-ids address this calculation. Source ids address a reading in the retained,
 * redacted report, even when unrelated reports enter or leave the request. */
export function engineeringObservationTrace(turns: readonly string[], state: ReturnType<typeof engineeringObservationState>) {
  const occurrences = new Map<string, number>();
  const reports = turns.map(text => {
    const hash = createHash("sha256").update(text).digest("hex");
    const occurrence = (occurrences.get(hash) ?? 0) + 1;
    occurrences.set(hash, occurrence);
    return hash + ":" + occurrence;
  });
  const sourceIds = new Map(state.readings.map(q => [q.id, reports[q.turn] + ":" + q.start + "-" + q.end]));
  const revisions = new Set(state.superseded.values());
  return state.readings.map(q => {
    const supersededBy = state.superseded.get(q.id);
    return {
      id:q.id, observationId:sourceIds.get(q.id)!, originalObservationId:sourceIds.get(originalMeasurement(state,q).id)!, turn:q.turn, start:q.start, end:q.end,
      value:q.value, unit:q.unit, origin:"REPORTED",
      sample:measurementSample(turns,q), supersededBy:supersededBy ?? null,
      supersededByObservationId:supersededBy ? sourceIds.get(supersededBy) : null,
      unresolved:state.unresolved.has(q.id),
      temporalStatus:state.unresolved.has(q.id) ? "UNRESOLVED" : supersededBy ? "SUPERSEDED" :
        revisions.has(q.id) ? "CORRECTED" : q.turn === turns.length - 1 ? "CURRENT" : "EARLIER",
    };
  });
}
