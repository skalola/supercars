type Direction = "upstream" | "downstream";

type Placement = {
  alias: string;
  direction: Direction;
  segment: string;
  adjacent: boolean;
};

const station = String.raw`(?:station|tap|port|point|pickup|sensor|gauge|location)`;
const tag = String.raw`[a-z0-9]+(?:[-_][a-z0-9]+)*`;
const labelled = String.raw`(?:${station}\s*(?:#\s*|[-:]\s*|\s+)(?<alias>${tag})|(?<bare>[a-z][0-9]?))`;
const sidePattern = String.raw`(?:upstream(?: face)?|downstream(?: face)?|before|after|(?:(?:at|on) (?:the )?)?(?:inlet|outlet)(?: face| side| port)?)`;
const proximity = String.raw`(?:immediately|directly|just|right)`;
const target = String.raw`(?<segment>[a-z0-9]+(?:[- ][a-z0-9]+){0,6}?)(?=\s+(?:and|while|with|during|in|respectively|both)\b|[,;.!?]|$)`;
const filledPlacement = new RegExp(
  String.raw`\b${labelled}\s*(?:[:=]\s*|(?:is|was|sits?|lies?|located|positioned|placed|mounted|installed)\s+)*(?<near>${proximity})?\s*(?<side>${sidePattern})\s+(?:(?:of|to)\s+)?(?:the |a |an )?${target}`, "gi",
);
const respectivePair = new RegExp(
  String.raw`\b(?<first>(?:${station}\s+(?:#\s*)?)?${tag})\s+and\s+(?<second>(?:${station}\s+(?:#\s*)?)?${tag})\s+(?:(?:are|were|sit|lie|are positioned|were placed)\s+)?(?<near>${proximity})?\s*(?<one>${sidePattern})\s+and\s+(?<two>${sidePattern})\s+(?:(?:of|to)\s+)?(?:the |a |an )?${target}\s*,?\s*respectively\b`, "gi",
);
const inversePlacement = new RegExp(
  String.raw`\b(?<near>${proximity})?\s*(?<side>${sidePattern})\s+(?:(?:of|to)\s+)?(?:the |a |an )?(?<segment>[a-z0-9]+(?:[- ][a-z0-9]+){0,6}?)\s+(?:is|was|sits?|lies?)\s+(?:the )?${labelled}\b`, "gi",
);
const bracketPair = new RegExp(
  String.raw`\b(?:${station}s\s+)?(?<first>(?:${station}\s+(?:#\s*)?)?${tag})\s+and\s+(?<second>(?:${station}\s+(?:#\s*)?)?${tag})\s+(?<near>${proximity})?\s*(?:bracket|straddle)\s+(?:the |a |an )?${target}`, "gi",
);
const portPlacement = new RegExp(
  String.raw`\b(?:at|on|from)\s+(?:the |its )?(?<port>inlet|outlet)(?:\s+(?:${station}|pressure))?\s+of\s+(?:the |a |an )?${target}`, "gi",
);
const negated = /\b(?:not|never|no|without|unknown|unconfirmed|assumed|hypothetical|might|could|would|swapped|relabelled|relabeled)\b/i;
const reversedFlow = /\b(?:reverse|reversed|reversing|bidirectional) (?:flow|the flow)\b/i;
const invalidTag = /^(?:at|of|to|the|before|after|upstream|downstream|inlet|outlet|pressure|pressures|was|is|were|read|reads|gauge|static|and|or|both|from|on|this|that)$/i;

function direction(side: string): Direction {
  return /\b(?:upstream|before|inlet)\b/i.test(side) ? "upstream" : "downstream";
}

function alias(label: string) {
  return label.toLowerCase().replace(new RegExp(String.raw`^${station}\s+#?\s*`, "i"), "");
}

function validSegment(segment: string) {
  return segment && !/^(?:it|this|that|there|same|reading|pressure|reported)\b/i.test(segment) &&
    !/\b(?:different|other|another|multiple|unknown|unconfirmed)\b/i.test(segment);
}

function placementContext(report: string, match: RegExpMatchArray) {
  const position = match.index ?? 0;
  const before = report.slice(0, position).split(/[.,;!?]|\band\b/i).at(-1) ?? "";
  return before.trim().split(/\s+/).slice(-4).join(" ") + " " + match[0];
}

function escape(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapPlacements(report: string) {
  const placements: Placement[] = [];
  let disputed = false;
  const add = (name: string, sideName: string, segmentName: string, adjacent: boolean, match: RegExpMatchArray) => {
    const tagName = alias(name);
    const normalizedSegment = segmentName.trim().toLowerCase();
    if (!tagName || invalidTag.test(tagName) && !/^(?:inlet|outlet)$/.test(tagName) || !validSegment(normalizedSegment)) return;
    if (negated.test(placementContext(report, match))) {
      disputed = true;
      return;
    }
    placements.push({ alias: tagName, direction: direction(sideName), segment: normalizedSegment, adjacent });
  };
  for (const match of report.matchAll(bracketPair)) {
    const { first, second, segment, near } = match.groups!;
    for (const name of [first, second]) {
      const key = escape(alias(name));
      const orientedField = new RegExp(String.raw`\b(?:${station}\s+)?${key}\b\s*(?:[:=]|\s+(?:is|was|sits?|lies?))?\s*(?<side>upstream|downstream)\b`, "gi");
      const orientedLabel = new RegExp(String.raw`\b(?<side>upstream|downstream)\s+(?:(?:${station})\s+)?(?:(?:is|was)\s+)?(?:labelled\s+|labeled\s+|marked\s+|[:=]\s*)?(?:${station}\s+)?${key}\b`, "gi");
      for (const orientation of [...report.matchAll(orientedField), ...report.matchAll(orientedLabel)]) {
        if (negated.test(placementContext(report, match))) {
          disputed = true;
          continue;
        }
        add(name, orientation.groups!.side, segment, Boolean(near) || /\bstraddle\b/i.test(match[0]), orientation);
      }
    }
  }
  const locations = [...report.matchAll(filledPlacement), ...report.matchAll(inversePlacement)]
    .sort((a,b) => a.index! - b.index!);
  for (const match of locations) {
    const { alias: tagName, bare, side, segment, near } = match.groups!;
    const after = report.slice((match.index ?? 0) + match[0].length);
    const extraSide = new RegExp(String.raw`^\s*,?\s+(?:and|or)\s+(?:${proximity}\s+)?(${sidePattern})\b`, "i").exec(after);
    if (extraSide && direction(side) !== direction(extraSide[1])) {
      disputed = true;
      continue;
    }
    // Ellipsis is resolvable only for one explicit, coordinated pair.
    // Do not propagate a segment across a new setup or another sentence.
    const prior = locations[0];
    const join = report.slice(prior.index! + prior[0].length,match.index);
    const linked = locations.length === 2 && match === locations[1] &&
      /^\s*,?\s*(?:and|while|whereas)\s*$/i.test(join) && placements.length === 1;
    const target = linked && /^(?:it|that|the same)$/i.test(segment)
      ? placements[0].segment : segment.replace(/^(?:that|this|(?:the )?same) /i,"");
    add(tagName ?? bare, side, target, Boolean(near) || /\b(?:inlet|outlet|face)\b/i.test(side), match);
  }
  for (const match of report.matchAll(respectivePair)) {
    const { first, second, one, two, near, segment } = match.groups!;
    if (direction(one) === direction(two)) continue;
    add(first, one, segment, Boolean(near) || /\b(?:inlet|outlet)\b/i.test(one), match);
    add(second, two, segment, Boolean(near) || /\b(?:inlet|outlet)\b/i.test(two), match);
  }
  for (const match of report.matchAll(portPlacement)) {
    const { port, segment } = match.groups!;
    add(port, port, segment, true, match);
  }
  return { placements, disputed };
}

// In a compact instrument log, tag, direction and target may be
// separated by annotations. Accept one of each per placement clause.
// Never pair by order or fill in the opposite role by elimination.
function stationFields(report:string): Placement[] {
  const placements:Placement[]=[];
  const anchor = new RegExp(String.raw`\b${station}\s+(?:(?:id|named|marked|labelled|labeled)\s+)?["']?#?(${tag})\b`,"gi");
  for (const clause of report.split(/[.;]|\b(?:and|whereas|while)\b/i)) {
    const tags=[...clause.matchAll(anchor)];
    const orientations=[...clause.matchAll(/\b(upstream|downstream|inlet|outlet)\b/gi)];
    if (tags.length !== 1 || orientations.length !== 1) continue;
    const label=tags[0][1].toLowerCase();
    if (invalidTag.test(label) || /^(?:reading|marked|named|at|near|positioned|located|installed|with|for|in|on|from|as|directly|immediately|just|before|after)$/i.test(label)) continue;
    const orientation=orientations[0][1];
    const segment=/\b(?:upstream|downstream|inlet|outlet)(?:[- ](?:side|face|port|end|flange))?\s+of\s+(?:the |a |an )?([\w-]+(?: [\w-]+){0,4}?)(?=\s+(?:is|was|sits|lies|with|on|at|during|for|in)\b|[,()]|$)/i.exec(clause.trim());
    if (!segment || !validSegment(segment[1])) continue;
    if (negated.test(clause) || /\b(?:far|remote|distant|away|offset|intervening|indirect|previously|moved|relocated)\b/i.test(clause)) return [];
    const adjacent=/\b(?:immediately|directly|just|adjacent|face|flange|inlet|outlet)\b/i.test(clause);
    placements.push({direction:direction(orientation),segment:segment[1].toLowerCase(),alias:label,adjacent});
  }
  return placements;
}

/** Bind station aliases to signed endpoint roles only when the report places both on the same span. */
export function projectStations(report: string): { report: string; adjacent: boolean } | undefined {
  if (!report || report.length > 2800 || reversedFlow.test(report)) return;
  const primary = mapPlacements(report);
  const { disputed } = primary;
  const fields = stationFields(report);
  const placements = fields.length === 2 && new Set(fields.map(p=>p.direction)).size === 2 &&
    primary.placements.every(old => fields.some(p=>p.alias === old.alias && p.direction === old.direction))
    ? fields : primary.placements;
  if (disputed || placements.length < 2) return;
  const byAlias = new Map<string, Placement>();
  for (const placement of placements) {
    const prior = byAlias.get(placement.alias);
    if (prior && (prior.direction !== placement.direction || prior.segment !== placement.segment)) return;
    byAlias.set(placement.alias, { ...placement, adjacent: placement.adjacent || Boolean(prior?.adjacent) });
  }
  const segments = new Set([...byAlias.values()].map(item => item.segment));
  const roles = new Set([...byAlias.values()].map(item => item.direction));
  if (segments.size !== 1 || roles.size !== 2 || byAlias.size !== 2) return;

  let normalizedReport = report;
  for (const item of byAlias.values()) {
    const replacement = item.direction + " tap";
    const name = escape(item.alias);
    const explicitLabel = new RegExp(
      String.raw`\b${station}\s*(?:#\s*|[-:]\s*|\s+)${name}\b(?:\s+(?:static\s+)?pressure\b)?`, "gi",
    );
    normalizedReport = normalizedReport.replace(explicitLabel, replacement);
    // A bare label is meaningful in a reading field or after a location preposition.
    const field = new RegExp(
      String.raw`\b${name}\b(?=\s*(?:(?:static\s+)?pressure\s*)?(?:[:=]|(?:was|is)\s+(?:at\s+)?[+-]?[\d.]|(?:read|showed|logged|recorded|registered|indicated|rated|rating|nominal|specified|measured|maximum|nameplate)\b))`, "gi",
    );
    const splitMarker = new RegExp(
      String.raw`([0-9A-Za-z²])\s+[—–]\s+(?:${station}\s+)?${name}\b(?=[.;!?]|$)`, "gi",
    );
    const atLabel = new RegExp(
      String.raw`\b(at|on|from|for)\s+(?:the\s+)?${name}\b(?![\w-]|\s+of\b)`, "gi",
    );
    normalizedReport = normalizedReport
      .replace(splitMarker, (_value, suffix: string) => suffix + " at " + replacement)
      .replace(field, replacement)
      .replace(atLabel, (_value, preposition: string) => preposition + " " + replacement);
  }
  normalizedReport = normalizedReport.replace(
    /\b(upstream|downstream) tap(?: static pressure| pressure| reading)?\s*(?:was\s+|is\s+)?(?:registered|indicated)\b/gi,
    "$1 tap read",
  );
  return { report: normalizedReport, adjacent: [...byAlias.values()].every(item => item.adjacent) };
}
