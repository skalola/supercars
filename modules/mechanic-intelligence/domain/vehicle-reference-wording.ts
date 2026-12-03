/** Normalize symptom wording for the local reference index. Identity and applicability use the original report. */
export function normalizeVehicleReferenceWording(message: string) {
  return message
    .replace(/\b(?:lurch|jolt)(?:s|es|ed|ing)?\b/gi, "jerks")
    .replace(/\b(?:step(?:ping)? on|foot on|tap(?:ping)?) the brakes?\b/gi, "applying the brakes")
    .replace(/\b(?:a\/?c|air[- ]con(?:ditioning)?)(?: (?:is|was))? (?:engaged|enabled|(?:turned|switched) on)\b/gi, "A/C on")
    .replace(/\b(?:a\/?c|air[- ]con(?:ditioning)?)(?: (?:is|was))? (?:disabled|(?:turned|switched) off)\b/gi, "A/C off")
    .replace(/\b(?:central|cent(?:er|re)) (?:dash )?(?:air )?registers?\b/gi, "center vents")
    .replace(/\b(?:icy|frigid|chilly)\b/gi, "cold")
    .replace(/\b(?:toasty|balmy)\b/gi, "warm")
    .replace(/\bhotter than\b/gi, "warmer than");
}
