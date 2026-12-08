export type PhysicsStage = "C" | "D" | "E" | "F" | "G";
type PerObjectiveStatus<T> = T extends { status: infer S } ? Omit<T, "status"> & { status: S | "MISSING_EVIDENCE" } : never;
export type EngineeringFindingFor<T> = PerObjectiveStatus<T> & {
  outcomeHypothesis?:string;
  objectives?: {question: string; status: "CALCULATED" | "NOT_ESTABLISHED_BY_CALCULATION"; requiredEvidence?: string}[];
};

export function eligiblePhysicsRequest(turns: readonly string[]) {
  const text = turns.join(" ");
  return !(
    !text ||
    text.length > 3500 ||
    turns.length > 8 ||
    /\b(?:safe|drive home|drive it|tow|smoke|fire|pedal|diagnos\w*|symptom|fault|replace|repair|install|what failed|where should|fault code|OEM procedure|part number)\b/i.test(
      text,
    )
  );
}
