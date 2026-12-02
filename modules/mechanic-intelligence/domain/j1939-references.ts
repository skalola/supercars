const pressureFindings: Readonly<Record<string, string>> = {
  "102/16": "Intake manifold pressure above range",
  "102/18": "Intake manifold pressure below range",
};
const pressureDetail = "This fault reports a pressure condition. The code alone cannot establish which component, if any, needs replacement.";
const pressureCheck = "Save the complete scan and tell the shop when the warning occurred. Ask it to follow the Detroit troubleshooting guide for the reported code and engine model.";
const controllerNames = /\b(MCM|motor control module|CPC|common powertrain controller|ACM|CPC4|TCM|ABS|ECM)\b/gi;
const conflictingIdentity = /\b(?:EPA\s*(?:07|10)|Cummins|PACCAR|Mack|(?:other|another|different) (?:control )?module)\b|\b(?:not|maybe|possibly) (?:an? |the )?(?:MCM|motor control module|CPC|common powertrain controller|GHG|DD)/i;

const detroitReferences: readonly {
  label: string;
  href: string;
  controller: string;
  emissions: string;
  engines: readonly string[];
  models?: readonly string[];
  findings: Readonly<Record<string, string>>;
  detail: string;
  nextCheck: string;
}[] = [
  {
    label: "Detroit Diesel bulletin 17 TS-13",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10189084-9999.pdf",
    controller: "MCM",
    emissions: "GHG14",
    engines: ["DD13"],
    models: ["471927", "471933", "471934", "471935"],
    findings: { ...pressureFindings, "3464/16": "Intake manifold pressure above range in restricted mode" },
    detail: pressureDetail,
    nextCheck: pressureCheck,
  },
  {
    label: "Detroit Diesel service bulletin 01 29-17",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10133580-9999.pdf",
    controller: "MCM",
    emissions: "GHG17",
    engines: ["DD5", "DD8"],
    findings: pressureFindings,
    detail: pressureDetail,
    nextCheck: pressureCheck,
  },
  {
    label: "Detroit Diesel service bulletin 07 07-17",
    href: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10156435-9999.pdf",
    controller: "CPC",
    emissions: "GHG17",
    engines: ["DD5", "DD8"],
    findings: {
      "111/1": "Engine coolant level reported very low",
      "111/18": "Engine coolant level reported low",
    },
    detail: "This is a coolant-level report. A technician can use the actual level and related circuit codes to distinguish coolant loss from a level-sensing problem.",
    nextCheck: "With the engine fully cold, check the reservoir level using the truck’s operator manual. Share the level, any recent coolant loss, and the complete scan with the shop.",
  },
];

export function resolveJ1939Reference(code: string, message: string) {
  const candidates = detroitReferences.filter(({ findings }) => Boolean(findings[code]));
  if (!candidates.length || conflictingIdentity.test(message)) return { knownCode: candidates.length > 0 };

  const engines = new Set(message.toUpperCase().match(/\bDD\d+\b/g));
  const emissions = new Set(message.toUpperCase().match(/\bGHG\s*\d+\b/g)?.map((value) => value.replace(/\s+/g, "")));
  const controllers = new Set([...message.matchAll(controllerNames)].map(([, value]) => {
    if (/^motor control module$/i.test(value)) return "MCM";
    if (/^common powertrain controller$/i.test(value)) return "CPC";
    return value.toUpperCase();
  }));
  const models = [...new Set(message.match(/\b471\d{3}\b/g))];
  if (engines.size !== 1 || emissions.size !== 1 || controllers.size !== 1) return { knownCode: true };

  const engine = [...engines][0];
  const match = candidates.find((reference) => reference.engines.includes(engine)
    && emissions.has(reference.emissions) && controllers.has(reference.controller)
    && (!reference.models || (models.length === 1 && reference.models.includes(models[0]))));
  if (!match) return { knownCode: true };

  return {
    knownCode: true,
    finding: match.findings[code],
    detail: match.detail,
    nextCheck: match.nextCheck,
    bulletin: {
      label: match.label,
      href: match.href,
      applicability: `Matches the reported ${match.controller} and ${match.emissions} ${engine}${match.models ? ` engine model ${models[0]}` : " engine"}.`,
      missingDetails: [],
    },
  };
}
