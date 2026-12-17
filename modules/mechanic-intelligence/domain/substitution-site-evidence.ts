const numberedSite = "cylinders?|injector ports?|sensor ports?|test ports?|ports?|banks?|channels?|positions?|stations?|wheels?|sockets?|bays?|slots?|fixtures?";
const sideSite = "(?:(?:front|rear)[ -])?(?:left|right)(?:[ -](?:front|rear))?(?: (?:wheel|corner|side|position))?|LF|RF|LR|RR";
const endpoint = "(?:\\d{1,2}|[A-Z])";
const sitePattern = "(?:" + numberedSite.split("|").map(name => name + " #?" + endpoint).join("|") + "|" + sideSite + ")";
export const location = new RegExp("\\b" + sitePattern + "\\b", "gi");
export const exclusiveLocation = new RegExp("\\b(?:at|on|from) (?:the )?" + sitePattern + "\\s+only[.! ]*$", "i");
export const reciprocalExchange = /\b(?:changed|traded|switched|swapped) (?:places|(?:their )?(?:positions|stations|ports|channels|locations))\b|\b(?:put|installed|fitted) each (?:[\w-]+ ){0,3}(?:where the other (?:was|had been)|in the other(?:'s|’s) (?:place|position|slot))\b/i;
export const exchange = new RegExp(reciprocalExchange.source + "|\\b(?:swapped|exchanged|interchanged|switched|traded|moved|after (?:swapping|exchanging|interchanging|moving))\\b", "i");
const spokenOrdinal: Readonly<Record<string, number>> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
const ordinalRole = new RegExp("\\b(" + Object.keys(spokenOrdinal).join("|") + "|\\d{1,2}(?:st|nd|rd|th)) (?:(?!(?:at|on|in|with|to|from|that|showed|recorded|had)\\b)[a-z-]+ ){0,3}?(" + numberedSite + ")\\b(?! [-#]?\\d)", "gi");

function normalizeSite(raw: string) {
  const text = raw.toLowerCase().replace(/#/g, "").replace(/-/g, " ").replace(/\s+/g, " ");
  const abbreviations: Record<string, string> = { lf: "front:left", rf: "front:right", lr: "rear:left", rr: "rear:right" };
  const abbreviated = abbreviations[text];
  if (abbreviated) return abbreviated;
  const labeled = /^(.*) (\d+|[a-z])$/.exec(text);
  if (labeled) return labeled[1].replace(/s$/, "") + ":" + (/^\d+$/.test(labeled[2]) ? Number(labeled[2]) : labeled[2]);
  const side = text.match(/\b(?:left|right)\b/)?.[0];
  const axle = text.match(/\b(?:front|rear)\b/)?.[0];
  return [axle, side].filter(Boolean).join(":");
}

function locations(clause: string, aliases?: ReadonlyMap<string, string>, inferredRole?: string) {
  // A declared role may govern both coordinated endpoints.
  const expanded = clause.replace(ordinalRole, (_match, ordinal: string, role: string) =>
    role + " " + (spokenOrdinal[ordinal.toLowerCase()] ?? Number.parseInt(ordinal, 10)))
    .replace(new RegExp("\\b(" + numberedSite + ") #?(" + endpoint + ")\\s+(?:and|with|to)\\s+#?(" + endpoint + ")\\b", "gi"),
      (phrase, role: string, first: string, second: string) => validLabel(first) && validLabel(second)
        ? role + " " + first + " and " + role + " " + second : phrase);
  const matches = [...new Set([...expanded.matchAll(location)].filter(match =>
    (!/\b(?:was|is|has|had|have) $/i.test(expanded.slice(0, match.index)) || !/^left$/i.test(match[0])) &&
      !/\s#?[a-z]$/.test(match[0]),
  ).map(match => {
    const normalized = normalizeSite(match[0]);
    const [role, id] = normalized.split(":");
    return aliases?.has(role) ? aliases.get(role) + ":" + id : normalized;
  }))];
  if (!matches.length && inferredRole) {
    const endpoints = new RegExp("\\b(?:from|between)\\s+#?(" + endpoint + ")\\s+(?:to|and)\\s+#?(" + endpoint +
      ")(?!\\d|\\.\\d)(?=\\s*(?:[,.;!?]|$))", "i").exec(clause);
    if (endpoints && endpoints.slice(1).every(validLabel) && exchange.test(clause))
      return [...new Set(endpoints.slice(1).map(id => normalizeSite(inferredRole + " " + id)))];
    const tagged = new RegExp("\\b(?:at|on|in)\\s+#(" + endpoint + ")\\b", "i").exec(clause);
    if (tagged && validLabel(tagged[1])) return [normalizeSite(inferredRole + " " + tagged[1])];
  }
  const axles = new Set(matches.filter(value => /^(?:front|rear):/.test(value)).map(value => value.split(":")[0]));
  return axles.size === 1 ? [...new Set(matches.map(value =>
    /^(?:left|right)$/.test(value) ? [...axles][0] + ":" + value : value))] : matches;
}

function validLabel(label: string) {
  return /^(?:[A-Z]|\d{1,2})$/.test(label);
}

export function coordinatedSites(clause: string, resolve = locations) {
  const options = [...clause.matchAll(/,?\s+(?:and|but|while|whereas)\s+/gi)].flatMap(match => {
    const first = clause.slice(0, match.index);
    const second = clause.slice(match.index + match[0].length);
    const a = resolve(first);
    const b = resolve(second);
    return a.length === 1 && b.length === 1 && a[0] !== b[0] ? [[first, second]] : [];
  });
  return options.length === 1 ? options[0] : undefined;
}

export function siteResolver(reports: readonly string[]) {
  const reportedSites = [...new Set(reports.flatMap(clause => locations(clause)))];
  const roles = [...new Set(reportedSites
    .filter(site => /:(?:\d+|[a-z])$/.test(site)).map(site => site.split(":")[0]))];
  const aliases = new Map<string, string>();
  for (const role of roles.filter(role => role.includes(" "))) {
    const unqualified = role.split(" ").at(-1)!;
    if (roles.filter(other => other.endsWith(" " + unqualified)).length === 1) aliases.set(unqualified, role);
  }
  const uniqueRoles = [...new Set(roles.map(role => aliases.get(role) ?? role))];
  const axles = [...new Set(reportedSites.filter(site => /^(?:front|rear):/.test(site)).map(site => site.split(":")[0]))];
  return (clause: string) => [...new Set(locations(clause, aliases, uniqueRoles.length === 1 ? uniqueRoles[0] : undefined)
    .map(site => axles.length === 1 && /^(?:left|right)$/.test(site) ? axles[0] + ":" + site : site))];
}

export function normalizeSiteAbbreviations(text: string) {
  const names: Readonly<Record<string, string>> = { ch: "channel", pos: "position", stn: "station" };
  return text.replace(/\b(ch|pos|stn)\.?\s+([a-z]|\d{1,2})\b/gi, (phrase, role: string, label: string) =>
    validLabel(label) ? names[role.toLowerCase()] + " " + label : phrase);
}

export function sitesWithExchangeRoles(
  text: string,
  explicit: string[],
  original: string,
  destination: string,
) {
  const atOriginal = /\b(?:original|old|source|same) (?:site|side|location|position|station|channel|port|socket)\b/i.test(text);
  const atDestination = /\b(?:(?:new|opposite|other|recipient|destination) (?:site|side|location|position|station|channel|port|socket)|(?:at|on|in) (?:the )?destination)\b/i.test(text);
  return [...new Set([...explicit, ...(atOriginal ? [original] : []), ...(atDestination ? [destination] : [])])];
}
