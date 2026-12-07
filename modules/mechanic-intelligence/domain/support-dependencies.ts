// A support can carry a load only while the surface carrying that support is
// intact. Keep each asserted loss attached to its source event.
export function invalidSupport(observations: readonly string[]) {
  for (const [event, report] of observations.entries()) {
    for (const clause of report.split(/[.!?;]/)) {
      if (/\b(?:if|would|could|might|not|never)\b/i.test(clause)) continue;
      const loss = /\b(floor|ground|pavement|concrete|surface)\s+(?:underneath|under|beneath)\s+(?:(?:the|a|one|left|right|front|rear|jack)\s+)*(stand|jack|ramp|lift)\b\s+(?:(?:has|had|just|suddenly|then)\s+)*(?:crumbled|collapsed|cracked|gave way|sank|subsided)\b/i.exec(clause);
      if (loss) return {relation:"SUPPORTED_BY" as const, entity:loss[2].toLowerCase(),
        supportingEntity:loss[1].toLowerCase(), state:"INTEGRITY_LOST" as const,
        event, evidence:loss[0]};
    }
  }
}
