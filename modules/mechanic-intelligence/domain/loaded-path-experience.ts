import { planChoices } from "./engineering-plan-options";

export const voltageBalance = "principle:series-voltage-balance";
export const pathPrerequisites = [
  "One energized low-voltage DC load in one observation.",
  "Battery, feed and return terminal potentials measured relative to the battery negative post.",
  "Three distinct labeled readings in volts, with battery >= feed >= return >= 0.",
  "The inquiry asks for voltage distribution or relative loss only.",
];

const component =
  "(?:(?:radiator |cooling |blower |wiper |fan )?motor|(?:fuel |washer |coolant )pump|blower|fan)";
const load = new RegExp(
  "^(?:the |my |our )?" + component + " (?:is|was) (?:energized|under load|switched on)$",
  "i",
);
const reference =
  /^(?:relative to|referenced to|measured from) (?:the )?(?:battery negative|negative battery) (?:post|terminal),?\s+/i;
export const pathRoles = ["battery", "feed", "return"] as const;
export type PathRole = (typeof pathRoles)[number];
const terminal =
  /^(?:the )?(battery|feed|return)(?: terminal)? (?:reads?|was|is|measured) (\d+(?:\.\d+)?)\s*(?:v|volts?)$/i;
const question =
  /^(?:which side (?:has|had) (?:the )?(?:larger|greater|higher) (?:voltage )?(?:drop|loss)|what (?:is|was) the voltage across the load|compare the (?:supply|feed) and return (?:voltage )?(?:drops|losses))\?$/i;

// Select only a complete, affirmative report. Additional observations, questions,
// corrections, mixed grounds or other circuits require independent interpretation.
export function matchedLoadedPath(turns: readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 500) return;
  const clauses = turns[0].trim().split(/[.;]\s+(?=[a-z])/i);
  if (
    clauses.length !== 3 ||
    !load.test(clauses[0]) ||
    !question.test(clauses[2]) ||
    !reference.test(clauses[1])
  )
    return;
  const readings = clauses[1].replace(reference, "").split(/,\s*(?:and\s+)?|\s+and\s+/i);
  if (readings.length !== 3) return;
  const points = new Map<string, { id: string; value: number }>();
  for (const [index, reading] of readings.entries()) {
    const m = terminal.exec(reading);
    if (!m) return;
    points.set(m[1].toLowerCase(), { id: "q" + index, value: Number(m[2]) });
  }
  const battery = points.get("battery"),
    feed = points.get("feed"),
    ground = points.get("return");
  if (
    !battery ||
    !feed ||
    !ground ||
    battery.value <= 0 ||
    battery.value > 16 ||
    feed.value > battery.value ||
    ground.value > feed.value
  )
    return;
  const args = [battery.id, feed.id, ground.id];
  const calculation = ["loaded_path", ...args].join(" ");
  if (!planChoices(turns).choices.includes(calculation)) return;
  return {
    calculation,
    args,
    ids: { battery: battery.id, feed: feed.id, return: ground.id },
    battery: battery.value,
    feed: feed.value,
    ground: ground.value,
  };
}

// Only these authored, public bench exercises can opt in. No customer text is retained for learning.
export const publicPathExercises = [
  "The fan motor is energized. Relative to the battery negative post, the battery reads 13 V, feed reads 12 V and return reads 2 V. Which side has the larger voltage loss?",
  "The fan motor is under load. Measured from the negative battery terminal, the battery reads 12 V, feed reads 10 V and return reads 0.5 V. Compare the supply and return losses?",
] as const;
