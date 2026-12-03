export type VehicleReferenceScope = {
  markets?: readonly string[];
  engineLiters?: number;
  engineCodes?: readonly string[];
  builtBefore?: string;
  body?: "soft top";
  transmission?: "manual";
  egrActive?: true;
};

const marketCodes: Record<string, string> = {
  us: "US", usa: "US", american: "US", "united states": "US",
  canada: "CA", canadian: "CA", mexico: "MX", mexican: "MX",
  korea: "KR", korean: "KR", "south korea": "KR", "south korean": "KR",
};

const marketName = String.raw`u\.?s\.?(?:a\.?)?|american|united states|canada|canadian|mexico|mexican|(?:south |north )?korean?|uk|british|eu|europe|european|japan|japanese|australia|australian`;

function read<T>(message: string, pattern: RegExp, normalize: (value: string) => T) {
  const matches = [...message.matchAll(pattern)];
  // Alternatives, corrections and negative descriptions are insufficient evidence.
  return matches.filter((match) => !/\b(?:not|no|without)\s+(?:(?:the|an?)\s+)?$/i.test(message.slice(0, match.index)))
    .map((match) => normalize(match[1]));
}

function isIsoDate(date: string) {
  const time = Date.parse(date);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}

export function readVehicleReferenceFacts(message: string) {
  const market = (value: string) => marketCodes[value.toLowerCase().replaceAll(".", "")] ?? value.toUpperCase();
  return {
    markets: [
      ...read(message, new RegExp(String.raw`\b(${marketName})[- ]+market\b`, "gi"), market),
      ...read(message, new RegExp(String.raw`\b(?:original market|market)\s*(?::|is)\s*(${marketName})\b`, "gi"), market),
      ...read(message, new RegExp(String.raw`\b(?:originally (?:sold|delivered|marketed)|first sold) (?:in|for) (?:the )?(${marketName})\b`, "gi"), market),
    ],
    engineLiters: read(message, /\b(\d\.\d)\s*(?:l|lit(?:er|re)s?)\b/gi, Number),
    engineCode: [
      ...read(message, /\bengine code\s*(?::|is)?\s*([a-z0-9][a-z0-9-]+)\b/gi, (value) => value.toUpperCase())
        .filter((code) => /\d/.test(code) && !/^[PBCU][\dA-F]{4}(?:-|$)/.test(code)),
      ...read(message, /\b(LGZ|LFX|LCV|LWN|2ZR-FXE|2ZR-FE|VQ35(?:DE|DD)?|QR25(?:DE)?)\b/gi, (value) => value.toUpperCase()),
    ],
    builtBefore: read(message, /\b(?:built(?: on| in)?|build date\s*:?)\s+(\d{4}-\d{2}-\d{2})\b/gi, (value) => value)
      .filter(isIsoDate),
    body: read(message, /\b(soft[- ]top|rf|retractable fastback|hard[- ]top)\b/gi, (value) => value.toLowerCase().replaceAll("-", " ")),
    transmission: read(message, /(?<!owner['’]s )(?<!service )(?<!repair )\b(manual(?: transmission)?|stick shift|automatic|auto trans|cvt)\b/gi, (value) => /^(?:manual|stick)/i.test(value) ? "manual" : "automatic"),
    egrActive: read(message, /\b(?:egr|exhaust gas recirculation) (?:was |is )?(not active|inactive|closed|active|open)\b/gi, (value) => /^(?:active|open)$/i.test(value)),
  };
}

export function missingVehicleReferenceDetails(scope: VehicleReferenceScope, facts: ReturnType<typeof readVehicleReferenceFacts>, vinRangeMatches = false) {
  const { markets, builtBefore, engineCodes } = scope;
  const checks: readonly (readonly [label: string, outcomes: readonly boolean[] | undefined])[] = [
    ["original market", markets && facts.markets.map((market) => markets.includes(market))],
    ["engine size", scope.engineLiters === undefined ? undefined : facts.engineLiters.map((liters) => liters === scope.engineLiters)],
    ["engine code", engineCodes && facts.engineCode.map((code) => engineCodes.includes(code))],
    ["build date", builtBefore && (facts.builtBefore.length || !vinRangeMatches) ? facts.builtBefore.map((date) => date < builtBefore) : undefined],
    ["roof type", scope.body && facts.body.map((body) => body === scope.body)],
    ["transmission type", scope.transmission && facts.transmission.map((transmission) => transmission === scope.transmission)],
    ["EGR status during the misfire", scope.egrActive && facts.egrActive],
  ];
  if (checks.some(([, outcomes]) => outcomes?.includes(false))) return undefined;
  return checks.filter(([, outcomes]) => outcomes?.length === 0).map(([label]) => label);
}
