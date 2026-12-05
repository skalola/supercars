import { readDiagnosticCodeTokens } from "./diagnostic-code-reference";
import type { DiagnosticBulletinLink } from "./vehicle-diagnostic-references";

const pressureFindings: Readonly<Record<string, string>> = {
  "102/16": "Intake manifold pressure above range",
  "102/18": "Intake manifold pressure below range",
};
const pressureDetail = "This fault reports a pressure condition. The code alone cannot establish which component, if any, needs replacement.";
const pressureCheck = "Save the complete scan and tell the shop when the warning occurred. Ask it to follow the Detroit troubleshooting guide for the reported code and engine model.";
const controllerNames = /\b(MCM|motor control module|CPC|common powertrain controller|ACM|CPC4|TCM|ABS|ECM)\b/gi;
const conflictingIdentity = /\b(?:EPA\s*(?:07|10)|Cummins|PACCAR|Mack|Volvo|(?:other|another|different) (?:control )?module)\b|\b(?:not|maybe|possibly) (?:an? |the )?(?:MCM|motor control module|CPC|common powertrain controller|GHG|DD)/i;
const coolantDetail = "This is a coolant-level report. A technician can use the actual level and related circuit codes to distinguish coolant loss from a level-sensing problem.";
const coolantCheck = "With the engine fully cold, check the reservoir level using the truck’s operator manual. Share the level, any recent coolant loss, and the complete scan with the shop.";
const coolantFaultPair = /\b(?:P2560-00[ \t/,–—-]+SPN[ \t:]+111[ \t/,–—-]+FMI[ \t:]+1|SPN[ \t:]+111[ \t/,–—-]+FMI[ \t:]+1[ \t/,–—-]+P2560-00)\b(?![.-][a-z0-9])/gi;

type J1939Resolution = { knownCode: boolean; question?: string } & (
  | { bulletin?: undefined }
  | { bulletin: DiagnosticBulletinLink; pairedCode?: string; finding: string; detail: string; nextCheck: string }
);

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
    detail: coolantDetail,
    nextCheck: coolantCheck,
  },
];

export function omitPairedCoolantCodeFromLookup(message: string) {
  const remaining = message.replace(coolantFaultPair, "");
  return remaining !== message && !readDiagnosticCodeTokens(remaining).some(({ base }) => base === "P2560");
}

function resolveRemoteCoolantReference(message: string): J1939Resolution | undefined {
  const pairedCode = [...message.matchAll(coolantFaultPair)][0]?.[0];
  const mack = /\bMack\b/i.test(message);
  const volvo = /\bVolvo\b/i.test(message);
  if (!mack && !volvo) return undefined;

  let question = "Which vehicle produced this fault line?";
  if (mack !== volvo) question = mack
    ? "Did this fault line come from a Mack GuardDog Connect alert?"
    : "Can you confirm this is a Volvo bus and give its U.S. emissions label?";
  if (!pairedCode) question += " Please paste the scan line showing both fault formats.";
  const scoped = { knownCode: true, question };
  if (!pairedCode || (mack && volvo) || /\b(?:Detroit|DD\d+|GHG\s*\d+|Cummins|PACCAR|CPC[4]?|MCM|TCM|ABS)\b/i.test(message)
    || /\b(?:not|maybe|possibly) (?:an? |the )?(?:Mack|GuardDog Connect|Volvo|US\s*\d+)\b/i.test(message)) return scoped;

  const emissions = [...new Set(message.toUpperCase().match(/\bUS\d{2}\b/g))];
  const volvoBus = /\bVolvo (?:bus(?:es)?|coach(?:es)?)\b/i.test(message) && !/\bVolvo trucks?\b/i.test(message);
  const guardDog = /\bGuardDog Connect\b/i.test(message);
  if (mack ? !guardDog : guardDog || !volvoBus || emissions.length !== 1 || !/^US(?:1\d|20)$/.test(emissions[0])) return scoped;

  return {
    ...scoped,
    pairedCode,
    finding: "Engine coolant level reported low",
    detail: mack ? `${coolantDetail} The GuardDog bulletin applies to a remote alert that also uses oil and coolant temperatures.` : coolantDetail,
    nextCheck: "With the engine fully cold, check the reservoir level using the vehicle’s operator manual. Share the level, any recent coolant loss, and the complete report with the shop.",
    bulletin: {
      label: mack ? "Mack GuardDog Connect bulletin GDC18-056" : "Volvo Buses remote diagnostics bulletin RD18-002",
      href: mack ? "https://static.nhtsa.gov/odi/tsbs/2020/MC-10173133-0001.pdf#page=1" : "https://static.nhtsa.gov/odi/tsbs/2020/MC-10175350-0001.pdf",
      applicability: mack ? "Reference for the reported Mack GuardDog Connect alert." : `Matches the reported Volvo bus and ${emissions[0]} emissions label.`,
      missingDetails: [],
    },
  };
}
export function resolveJ1939Reference(code: string, message: string): J1939Resolution {
  const remote = code === "111/1" ? resolveRemoteCoolantReference(message) : undefined;
  if (remote) return remote;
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
