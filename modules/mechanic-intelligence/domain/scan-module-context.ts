import { readDiagnosticCodeTokens } from "./diagnostic-code-reference";

const modules = [
  { label: "Electric power steering", aliases: ["electric power steering", "power steering", "eps", "pscm"] },
  { label: "Airbag and restraint system", aliases: ["supplemental restraint system", "airbag control", "airbag", "srs", "rcm"] },
  { label: "Driver support system", aliases: ["driver support system", "driver support", "acc/cmbs", "multipurpose camera"] },
  { label: "Image processing module A", aliases: ["image processing module a", "ipma"] },
  { label: "Antilock brakes", aliases: ["anti-lock brake system", "antilock brake system", "abs"] },
  { label: "Powertrain control", aliases: ["powertrain control module", "engine control module", "pcm", "ecm"] },
  { label: "Transmission control", aliases: ["transmission control module", "tcm"] },
  { label: "Body control", aliases: ["body control module", "bcm"] },
] as const;

export type ScanModule = typeof modules[number]["label"];

const aliases = new Map<string, ScanModule>(modules.flatMap(({ label, aliases }) => aliases.map((alias) => [alias, label])));
const modulePattern = [...aliases.keys()].sort((a, b) => b.length - a.length).join("|");
const reportingModule = new RegExp(String.raw`\b(?:reported by|logged by|from|stored in|in the|module\s*(?:is|:)|system\s*(?:is|:))\s*(?:the )?(${modulePattern})\b`, "gi");
const reportingCode = new RegExp(String.raw`\b(${modulePattern})(?: (?:module|unit))?\s+(?:reported|reports|shows?|logged|stored|has|gave)\b`, "gi");
const scannerHeading = new RegExp(String.raw`^(?:the )?(${modulePattern})(?: (?:module|unit))?\s*(?::|—|(?=\s+[PBCU][0-3]))`, "i");
const moduleField = new RegExp(String.raw`^(?:(?:it is|it's|(?:it came )?from|module is|module\s*:)\s*(?:the )?)?(${modulePattern})(?: (?:module|unit))?$`, "i");
const moduleInParentheses = new RegExp(String.raw`\(\s*(${modulePattern})(?: (?:module|unit))?\s*\)`, "gi");
const alternativeModule = new RegExp(String.raw`\bor\s+(?:the )?(${modulePattern})\b`, "gi");
const correctionMarker = /(?:^|[.!?;\n])\s*(?:correction\s*[:,]|corrected scan(?:ner)? (?:reading|line)\s*:|i misread (?:it|the scanner)\s*[:,–—])\s*/gi;

export function readScanCorrections(text: string) {
  return [...text.matchAll(correctionMarker)].flatMap((marker) => {
    const offset = marker.index + marker[0].length;
    const line = text.slice(offset).split(/[.!?;\n]/, 1)[0];
    const bases = [...new Set(readDiagnosticCodeTokens(line).map(({ base }) => base))];
    return bases.length === 1 ? [{ base: bases[0], offset }] : [];
  });
}

export function readScanCodeContext(report: string, base: string) {
  // A marked correction supersedes an earlier reading of the same code family.
  const revised = readScanCorrections(report).findLast((correction) => correction.base === base);
  const text = revised ? report.slice(revised.offset) : report;
  const tokens = readDiagnosticCodeTokens(text);
  const matching = tokens.filter((token) => token.base === base);
  const suffixes = new Set(matching.flatMap(({ detail }) => detail ? [detail] : []));
  const modulesReported = new Set<ScanModule>();
  const oneCode = tokens.every((token) => token.base === base);
  const textClauses = text.split(/[.\n,;!?]+/).map((clause) => clause.trim());

  for (const clause of textClauses) {
    const clauseCodes = readDiagnosticCodeTokens(clause);
    const moduleOnly = oneCode && !clauseCodes.length ? moduleField.exec(clause)?.[1] : undefined;
    const hasOnlyThisCode = clauseCodes.length > 0 && clauseCodes.every((token) => token.base === base);
    const explicit = hasOnlyThisCode ? [
      scannerHeading.exec(clause)?.[1],
      ...[...clause.matchAll(reportingModule), ...clause.matchAll(reportingCode), ...clause.matchAll(moduleInParentheses)]
        .filter((match) => !/\b(?:not|never|rather than)\s*$/i.test(clause.slice(0, match.index)))
        .map((match) => match[1]),
    ] : [moduleOnly];
    if (explicit.some(Boolean)) explicit.push(...[...clause.matchAll(alternativeModule)].map((match) => match[1]));
    for (const name of explicit) {
      const moduleName = name && aliases.get(name.toLowerCase());
      if (moduleName) modulesReported.add(moduleName);
    }
  }

  // A separated one-digit or mistyped suffix should be copied from the scanner.
  const malformedSuffix = new RegExp(String.raw`\b${base}[ \t]*[-–:][ \t]*(?:[0-9][0-9A-Z]{0,5}|[A-FIOQ]{1,2})\b`, "gi");
  const malformed = [...text.matchAll(malformedSuffix)].find(([value]) => !readDiagnosticCodeTokens(value)[0]?.detail)?.[0];
  const [moduleName] = modulesReported;
  const [suffix] = suffixes;
  return {
    rawCode: malformed ?? matching.find(({ detail }) => detail)?.raw ?? matching[0]?.raw ?? base,
    module: modulesReported.size === 1 ? moduleName : undefined,
    suffix: suffixes.size === 1 && !malformed ? suffix : undefined,
    ambiguous: modulesReported.size > 1 || suffixes.size > 1 || Boolean(malformed),
  };
}
