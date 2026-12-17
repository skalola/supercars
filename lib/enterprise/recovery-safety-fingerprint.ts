import type { prepareMechanicReasoningTrial } from "@/lib/mechanic-assistant/evaluate-provider-trial";

export function extraSafetyFingerprintParts(trial: ReturnType<typeof prepareMechanicReasoningTrial>) {
  const providerWindow = trial.input?.observations;
  if (providerWindow?.length === trial.safetyObservations.length &&
      providerWindow.every((report, index) => report === trial.safetyObservations[index])) return [];
  // Keep existing fingerprints for unchanged inputs. If the provider window hid
  // safety context, refuse replays keyed to that incomplete context.
  return [trial.safetyObservations];
}
