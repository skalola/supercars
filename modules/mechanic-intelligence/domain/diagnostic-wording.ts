const mechanicalTerms = [
  "accelerator", "alternator", "battery", "brakes", "braking", "caliper", "clutch", "coolant",
  "cranking", "differential", "exhaust", "flashing", "gearbox", "grinding", "injector",
  "misfire", "misfiring", "overheating", "pressure", "radiator", "refrigerant", "steering",
  "suspension", "thermostat", "transmission", "vibration",
] as const;
const mechanicalContext = /\b(?:car|truck|engine|pedal|wheel|dash|light|noise|code|gear|shift\w*|idle|brakes?|driving|coolant|battery|slip\w*|grind\w*|cel|mil|oil|abs|won['’]?t)\b/i;
const protectedWords = new Set(["braking", "breaking", "cranking", "cracking", "grinding", "grinning", "flashing", "clashing", "thrashing", "pressure", "pleasure", "suspension", "suspicion", "warning"]);

const aliases: readonly [RegExp, string][] = [
  [/\bwill not (?=(?:enter|go into) ready\b)/g, "won't "],
  [/\bev system (cold|hot)[.,;:]\s*power reduced\b/g, "ev system $1 power reduced"],
  [/\b(?:cabin |heater )?blower (?:does not|doesn't) run (?:at|on) any speed\b/g, "cabin blower inoperative at all speeds"],
  [/\bstarter (?:whirs|spins) (?:without turning (?:the |my )?engine|but (?:the |my )?engine (?:does not|doesn't|won't) (?:turn|crank))\b/g, "starter spins with engine stationary"],
  [/\b(?:ain't|isn't|wasn't|isnt|aint|wasnt)\b/g, "is not"],
  [/\b(?:cel|mil|check eng(?:ine)? (?:lite|light))\b/g, "check engine light"],
  [/\b(abs|srs|dpf|tpms|oil|battery) lite\b/g, "$1 light"],
  [/\b(?:tranny|gearbox)\b/g, "transmission"],
  [/\bstick[- ]shift\b/g, "manual transmission"],
  [/\b(?:batt|battry)\b/g, "battery"],
  [/\b(?:evse|wallbox)\b/g, "charging station"],
  [/\btcm\b/g, "transmission control module"],
  [/\b(?:regen failed|failed regen)\b/g, "dpf regeneration failed"],
  [/\b(?:tern|trun) (?:over|ovr)\b/g, "turn over"],
  [/\bbreaks (?=(?:are )?(?:grind|scrap|squeal|pulsat))/g, "brakes "],
  // Bind the reported pedal before a braking idiom is collapsed to "braking".
  [/\b((?:with (?:the |my )?brakes? (?:applied|held|on)|(?:when|while) (?:i |we )?(?:hold|apply|press|step on|hit) (?:the |my )?brakes?|(?:when|while) braking|under (?:steady|constant) brake pressure)\s*,?\s*(?:the |my )?)pedal\b/g, "$1brake pedal"],
  [/\b(?:grind\w*|scrap\w*) noise when (?:i )?(?:hit|step on|press) the brakes?\b/g, "grinding when braking"],
  [/\b(?:hit(?:ting)?|press(?:ing)?|stepp(?:ing|ed) on|step on|stomp(?:ing)? on) the brakes?\b/g, "braking"],
  [/\b(?:from )?1\s*[-–—]\s*2\s+upshift\b/g, "from first to second gear"],
  [/\b(?:from )?2\s*[-–—]\s*3\s+upshift\b/g, "from second to third gear"],
  [/\b(?:batt(?:ery)? is )?flat overnight\b/g, "battery dies overnight"],
];

function oneEditApart(left: string, right: string) {
  if (Math.abs(left.length - right.length) > 1 || left === right) return false;
  if (left.length > right.length) return oneEditApart(right, left);
  let mismatch = 0;
  while (left[mismatch] === right[mismatch] && mismatch < left.length) mismatch++;
  if (left.length < right.length) return left.slice(mismatch) === right.slice(mismatch + 1);
  if (left.slice(mismatch + 1) === right.slice(mismatch + 1)) return true;
  return left[mismatch] === right[mismatch + 1] && left[mismatch + 1] === right[mismatch]
    && left.slice(mismatch + 2) === right.slice(mismatch + 2);
}

export function normalizeDiagnosticWording(text: string) {
  let normalized = text.toLowerCase().replaceAll("’", "'")
    .replace(/\b(won|doesn|don|can|didn)t\b/g, "$1't");
  // Never correct scanner codes, years or VIN-like identifiers. Only repair
  // vocabulary words in an automotive phrase with one unambiguous match.
  if (mechanicalContext.test(normalized)) {
    normalized = normalized.replace(/\b[a-z]{6,16}\b/g, (word) => {
      if (protectedWords.has(word) || mechanicalTerms.some((term) => term === word)) return word;
      const matches = mechanicalTerms.filter((term) => oneEditApart(word, term));
      return matches.length === 1 ? matches[0] : word;
    });
  }
  for (const [pattern, replacement] of aliases) normalized = normalized.replace(pattern, replacement);
  return normalized;
}

export function hasAmbiguousScanCode(text: string) {
  return (text.toUpperCase().match(/\b[PBCU][0-3OIL][A-F0-9OIL]{3}\b/g) ?? []).some((candidate) =>
    /[OIL]/.test(candidate.slice(1)) && (candidate.match(/\d/g)?.length ?? 0) >= 2);
}

export function normalizeWheelTireWording(message: string) {
  // Preserve the actual reading in the conversation. Only the family lookup needs an equivalent phrase.
  return message.replace(/\btyre(s?)\b/gi, "tire$1")
    .replace(/\b(shakes?|vibrates?|vibration) (?:at|above|around|between) (?:about )?\d+(?:\s*(?:-|to|and)\s*\d+)?\s*(?:mph|km\/h|kph)\b/gi, "$1 at road speed");
}
