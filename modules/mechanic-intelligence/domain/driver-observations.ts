// Match relationships within one report. A component name on its own is not a symptom.
const cues = {
  "low-cylinder-compression": [
    /\bcompression (?:test|check|reading|result)s?\b/,
    /\bcyl(?:inder)?\s*(?:#?\d+|one|two|three|four|five|six)?\s*(?:(?:measured|tested|read|reads|was|is|came (?:back|in))\s+)?(?:low|lower|weak)\b/,
  ],
  "delayed-gear-engagement": [
    /\b(?:takes?|took|waits?|waited|delay(?:ed)?|hesitat\w*)\b/,
    /\b(?:seconds?|moments?|a while|delay(?:ed)?|hesitat\w*)\b/,
    /\b(?:engag\w*|go into|pick up) (?:in |into )?(?:drive|reverse)\b|\b(?:drive|reverse)\b.{0,38}\b(?:engage|engages|engagement|kick in)\b/,
  ],
  "clutch-slip": [
    /\b(?:rev(?:s| counter)?|rpm[s]?|engine speed|tach(?:ometer)?)\b.{0,18}\b(?:climb\w*|ris(?:e|es|ing)|jump\w*|shoot\w* up|goes up|went up|surge\w*)\b/,
    /\b(?:speed|speedometer|acceleration)\b.{0,12}\b(?:barely|hardly|unchanged|stays? (?:flat|constant|the same))\b|\b(?:barely|hardly) accelerat\w*\b/,
  ],
  "steering-wheel-off-center": [
    /\bsteering wheel\s+(?:(?:still|always)\s+)?(?:point\w*|sit\w*|tilt\w*|angled|leans?)\s+(?:(?:a little|slightly|to the|to|the)\s+)*(?:left|right)\b/,
    /\bstraight(?: ahead)?\b/,
  ],
} as const;

function outletTemperaturesDiffer(sentence: string) {
  if (!/\b(?:vents?|outlets?)\b/.test(sentence)) return false;
  const sides = [...sentence.matchAll(/\b(left|right|driver(?:'s)?|passenger(?:'s)?)\b(?:\s+(?:side|vent|front|outlet|air|feels?|is|blows?|was|runs?|much))*\s+(cold|cool|warm|hot)\b/g)];
  return sides.some(([, side, temp]) => sides.some(([, other, otherTemp]) =>
    /^(?:left|driver)/.test(side) !== /^(?:left|driver)/.test(other) && /^(?:warm|hot)$/.test(temp) !== /^(?:warm|hot)$/.test(otherTemp)));
}

type Observation = keyof typeof cues | "unequal-vent-temperature";
export function observedDiagnosticFamilies(report: string): Set<Observation> {
  const matches = new Set<Observation>();
  for (const sentence of report.split(/[.!?;\n]/)) {
    if (/\b(?:not|never|no longer|no|without|if|ruled out|fixed|resolved|didn't|doesn't)\b/.test(sentence)) continue;
    for (const key of Object.keys(cues) as (keyof typeof cues)[]) {
      if (key === "delayed-gear-engagement" && /\b(?:camera|lamp|light|display|screen)\b/.test(sentence)) continue;
      if (cues[key].every(cue => cue.test(sentence))) matches.add(key);
    }
    if (outletTemperaturesDiffer(sentence)) matches.add("unequal-vent-temperature");
  }
  return matches;
}
