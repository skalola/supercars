import { shutdownPressureLoss } from "./localization-evidence";
// General engineering comparisons. These are qualitative predictions under stated conditions.
export const diagnosticBranches = {
  loaded_supply: [
    {
      id: "feed_loss",
      when: "The energized load has low voltage and the larger wiring loss is on its feed.",
      supports: "A feed-side connection or conductor is a candidate.",
      next: "Localize the loss between adjacent points on the supply path.",
    },
    {
      id: "return_loss",
      when: "The energized load has low voltage and the larger wiring loss is on its return.",
      supports: "A return-side connection or conductor is a candidate.",
      next: "Localize the loss between adjacent points on the return path.",
    },
  ],
  delivery: [
    {
      id: "power_low",
      when: "Electrical delivery to the pump falls while the pressure discrepancy is present.",
      supports: "Pump supply or control remains a candidate.",
      next: "Compare the supply and return paths at the same command.",
    },
    {
      id: "power_correct",
      when: "Electrical delivery meets the applicable requirement while pressure remains low.",
      supports: "A flow restriction, regulation problem or insufficient pump output remains plausible.",
      next: "Use the specified pressure and flow checks to distinguish them.",
    },
  ],
  command_feedback: [
    {
      id: "response_present",
      when: "Independent observation shows the commanded action actually occurs while reported feedback disagrees.",
      supports: "The feedback or measurement path becomes a stronger candidate.",
      next: "Compare the independent observation with the sensor and reported value.",
    },
    {
      id: "response_absent",
      when: "The command changes but the expected physical response is absent.",
      supports: "Supply, actuation or mechanical load remains a candidate.",
      next: "Distinguish delivered input from mechanical response under the same conditions.",
    },
  ],
  shared_dependency: [
    {
      id: "shared_changes",
      when: "The common supply or return changes at the same time that both loads misbehave.",
      supports: "A shared dependency could account for both symptoms.",
      next: "Compare a shared point with the separate branch inputs during the event.",
    },
    {
      id: "branches_diverge",
      when: "The common point stays correct and only one downstream branch loses its input.",
      supports: "The discrepancy localizes downstream of the common point.",
      next: "Compare the affected branch against its verified circuit layout.",
    },
  ],
} as const;
export function hasDeliveryContext(turns: readonly string[]) {
  const text = turns.join(". ");
  const latest = turns.at(-1) ?? "";
  // Pressure is measured in many unrelated systems. A pump test requires an
  // identified delivery system, including after a change of topic.
  const delivery = /\b(?:(?:fuel|rail|hydraulic) (?:line |rail )?(?:pressure|pump|flow|delivery)|pump (?:supply|voltage|current|flow|delivery|pressure))\b/i;
  const otherSystem = /\b(?:tires?|tyres?|wheels?|compression test|condenser|boost pressure)\b/i;
  return delivery.test(text) && (!otherSystem.test(latest) || delivery.test(latest)) && !shutdownPressureLoss(text);
}

export function branchOptions(turns: readonly string[]) {
  const text = turns.join(" ");
  return Object.entries(diagnosticBranches)
    .filter(([method]) => {
      switch (method) {
        case "loaded_supply":
          return /feed|return|ground|voltage (?:drop|loss)/i.test(text);
        case "delivery":
          return hasDeliveryContext(turns);
        case "command_feedback":
          return /command|feedback|actuat/i.test(text);
        case "shared_dependency":
          return /\b(?:shared (?:feed|ground|return|supply|circuit)|common (?:feed|ground|return|supply))\b|\b(?:both|two)\b[^.!?]{0,80}\b(?:stop|fail|cut|quit|dim|drop out)(?:s|ped|ted|med|ed|ting|ming|ing)?\b/i.test(text);
        default:
          return false;
      }
    })
    .flatMap(([method, branches]) => branches.map((b) => ({ ...b, method })));
}

// A visible response and a stationary reported signal are observations on different channels.
// Use only the latest statement and require an affirmative physical observation.
export function reportedResponseMismatch(turn: string) {
  const positive =
    /\b(?:visibly|physically|independently)\s+(?:moves?|follows?|tracks?|opens?|closes?|responds?)\b/i;
  const stationary =
    /\b(?:feedback|signal|reported position)\b[^.;!?]{0,40}\b(?:fixed|unchanged|flat|stuck|stationary)\b/i;
  if (
    !positive.test(turn) ||
    !stationary.test(turn) ||
    /\b(?:not|never|hardly|barely|if|might|maybe)\b/i.test(turn)
  )
    return null;
  return {
    finding: "You observed physical movement while the reported feedback stayed fixed.",
    check:
      "Check whether the signal changes at the feedback sensor and whether that change reaches the controller, using the fitted wiring diagram.",
  };
}
