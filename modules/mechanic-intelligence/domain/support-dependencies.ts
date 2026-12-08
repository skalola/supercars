// A support can carry a load only while the surface carrying that support is
// intact. Keep each asserted loss attached to its source event.
export function invalidSupport(observations: readonly string[]) {
  for (const [event, report] of observations.entries()) {
    for (const clause of report.split(/[.!?;]/)) {
      if (/\b(?:if|whether|suppose|imagine|would|could|might|not|never)\b/i.test(clause)) continue;
      const contact = /\b(car|truck|van|vehicle|trailer)\s+(?:(?:has|had|just|partly|partially)\s+)*(?:(?:lifted|slid|slipped|shifted|moved|rolled|came) off|lost contact with)\s+(?:one of )?(?:(?:the|its|a|front|rear|left|right|axle|jack)\s+)*(stands?|ramps?|supports?)\b/i.exec(clause);
      if (contact) return {relation:"SUPPORTED_BY" as const, entity:contact[1].toLowerCase(),
        supportingEntity:contact[2].toLowerCase(), state:"CONTACT_LOST" as const, event, evidence:contact[0]};
      const loss = /\b(floor|ground|pavement|concrete|surface)\s+(?:underneath|under|beneath)\s+(?:(?:the|a|one|left|right|front|rear|jack)\s+)*(stand|jack|ramp|lift)\b\s+(?:(?:has|had|just|suddenly|then)\s+)*(?:crumbled|collapsed|cracked|gave way|sank|subsided)\b/i.exec(clause);
      if (loss) return {relation:"SUPPORTED_BY" as const, entity:loss[2].toLowerCase(),
        supportingEntity:loss[1].toLowerCase(), state:"INTEGRITY_LOST" as const,
        event, evidence:loss[0]};
    }
  }
}
