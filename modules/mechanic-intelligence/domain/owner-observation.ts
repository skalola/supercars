// Only a complete, unambiguous answer to an active question can supply its
// missing subject. Keep the original turn for the transcript and checkpoint.
export type OwnerObservationPrompt = "START_ACTION" | "NO_START_ACTION" | "DASH_LIGHTS" | "NOISE_TIMING" | "IDLE_SOUND";

export function clarifyOwnerObservation(prompt: OwnerObservationPrompt | undefined, raw: string): string | undefined {
  if (!prompt) return;
  const reply = raw.trim().toLowerCase().replaceAll("’", "'").replace(/[.!]+$/, "").trim();
  if (prompt === "START_ACTION" || prompt === "NO_START_ACTION") {
    if (prompt === "NO_START_ACTION" && /^(?:(?:it|the engine) )?(?:cranks?|turns? over)(?: normally)?$/.test(reply)) return "The engine turns over but won't start.";
    if (/^(?:it )?(?:just |only )?(?:clicks?(?: once)?|(?:one|a single|a) click)$/.test(reply)) return "It only clicks.";
    if (/^(?:it )?(?:stays? |stayed |was )?(?:silent|completely silent)$/.test(reply)) return "It stays silent and does not crank.";
  }
  if (prompt === "DASH_LIGHTS") {
    if (/^(?:they (?:stayed|stay|remained|were) )?(?:bright|on)$/.test(reply)) return "The dashboard lights stayed on.";
    if (/^(?:they )?(?:went (?:dark|out)|go out)$/.test(reply)) return "The dashboard lights go out.";
    if (/^(?:they )?(dimmed|flickered)$/.test(reply)) return `The dashboard lights ${reply.replace(/^they /, "")}.`;
  }
  if (prompt === "NOISE_TIMING" && /^(?:only |just )?(?:on |at |during )?(?:a |the )?cold start(?:up|s)?$/.test(reply)) {
    return "The noise occurs on cold startup.";
  }
  if (prompt === "IDLE_SOUND") {
    // A second sentence locating the shake adds evidence to the answer.
    const parts = reply.split(/[.!]\s+/);
    const location = parts[1];
    if (parts.length > 2 || (location && !/^i (?:feel|felt) (?:it|the (?:shake|shaking|vibration)) (?:in|through) (?:the |my )?(?:seat|cabin|floor|steering wheel)$/.test(location))) return;
    const remainder = location ? ` ${location}.` : "";
    if (/^(?:(?:it|the engine) (?:sounds?|sounded|runs?|ran) )?(?:rough|uneven|unevenly)$/.test(parts[0])) return "The engine sounds uneven." + remainder;
    if (/^(?:(?:it|the engine) (?:sounds?|sounded|runs?|ran) )?(?:steady|smooth|smoothly)$/.test(parts[0])) return "The engine sounds steady." + remainder;
  }
}

export function reportsNoise(symptom: string) {
  return /^(?:i (?:hear|heard)|there(?:'s| is)|my (?:car|truck|vehicle) (?:has|makes)) (?:a |an )?(?:(?:strange|weird|ticking|rattling|knocking) )?(?:noise|sound|rattle|ticking|knock)(?: (?:in|from) (?:the )?(?:front|back|rear|dash|engine bay))?[.!]?$/.test(symptom.trim());
}

// Keep sound, engine motion and lamp behavior separate. Clicking alone does
// not establish whether the crankshaft moved.
const otherStartCondition = /\b(?:before|after|yesterday|earlier|previously|at rest|engine off|ignition off|key off|last week)\b/i;
const uncertainStart = /\b(?:if|maybe|might|unsure|whether|would|possibly)\b/i;
const clickOnly = /\b(?:(?:all (?:i|we) (?:hear|heard)|the only (?:sound|noise)(?: (?:i|we) (?:hear|heard))?) (?:is|was)|(?:i|we) (?:only|just) (?:hear|heard)|(?:just|only)(?: makes?| made)?) (?:a |one |a single |a rapid )?click(?:s|ing)?\b|\b(?:clicks? (?:once|and (?:nothing|stays silent))|(?:single|rapid) click\w*)\b/i;
const noRotation = /\b(?:(?:won't|doesn't|didn't|does not|never) (?:crank|turn over)|no crank|silent after the click)\b/i;
const rotation = /\b(?:(?:the engine|it) (?:still )?(?:cranks|cranked|turns over|turned over)|(?:cranks|turns over) normally)\b/i;

export function startAttemptEvidence(report: string): "CLICK_ONLY" | "NO_ROTATION" | undefined {
  let evidence: "CLICK_ONLY" | "NO_ROTATION" | undefined;
  for (const clause of report.split(/(?<=[.!?;])/)) {
    if (clause.trimEnd().endsWith("?") || uncertainStart.test(clause)) continue;
    // "silent after the click" describes one event, unlike a reading before a start.
    if (otherStartCondition.test(clause.replace(/silent after the click/ig, "silent"))) continue;
    if (rotation.test(clause)) return;
    if (noRotation.test(clause)) evidence = "NO_ROTATION";
    else if (!evidence && clickOnly.test(clause)) {
      const sound = clause.replace(/(?:doesn't|didn't) start\b/ig, "");
      const negated = /\b(?:not|never|no longer|didn't|doesn't|don't|can't|couldn't)\b[^.!?;]{0,40}\bclick\w*\b/i.test(sound);
      if (!negated && !/\b(?:door lock|turn signal|blinker)\b/i.test(sound)) evidence = "CLICK_ONLY";
    }
  }
  return evidence;
}

export function startingLightObservation(report: string): "lost power" | "stayed on" | undefined {
  const observations = new Set<"lost power" | "stayed on">();
  const current = report.toLowerCase().split(/(?<=[.!?;])/).filter(sentence =>
    !otherStartCondition.test(sentence) && !sentence.trimEnd().endsWith("?") && !uncertainStart.test(sentence));
  for (const clause of current.flatMap(sentence => sentence.split(/,|\b(?:but|and)\b/))) {
    if (clause.trimEnd().endsWith("?")) continue;
    if (/\b(?:if|maybe|might|never|not|unsure|whether|or|would)\b|n't\b/.test(clause)) continue;
    const reading = /\b(?:dash(?:board)?(?: lights?)?|headlights?) (?:all |briefly )?(dim(?:s|med)?|flicker(?:s|ed)?|(?:go|goes|went) (?:out|dark)|(?:stay|stays|stayed|remain|remained) (?:bright|on|normal)|(?:is|are|were|was) (?:bright|normal|dead|off))\b/.exec(clause);
    if (reading) observations.add(/(?:bright|on|normal)$/.test(reading[1]) ? "stayed on" : "lost power");
  }
  if (observations.size === 1) return [...observations][0];
}
