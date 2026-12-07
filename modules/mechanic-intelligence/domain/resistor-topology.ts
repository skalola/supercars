// The two elements may be reduced only when the inquiry establishes their
// connections. A common junction by itself does not prove equal branch current.
const uncertain = /\b(?:not|never|unsure|unknown|unclear|whether|possibly|if|might|could be|may be|missing|unavailable)\b/i;
const closedJunction = /\b(?:no (?:other |third )?(?:branch|connection|wire|lead|tap|path)|nothing else (?:connects|joins)|unbranched|without (?:any |a )?(?:branch|tap)|only (?:those |these |the )?two (?:leads|ends|connections))\b/i;
const singlePath = /\b(?:(?:one|only|single) (?:continuous |current |conducting )?(?:path|route)|end[- ]to[- ]end|in succession)\b/i;

function namedConnections(report: string) {
  // A pair of named nodes is independent of resistor orientation. Restrict
  // identifiers to wiring labels; ordinary words must not become endpoints.
  const edge = /\b(?:from|between|across|connects?)\s+(?:(?:node|terminal|post|pin)s?\s+)?([A-Z]\d{0,2}|\d{1,2})\s*(?:to|and|[-–])\s*(?:(?:node|terminal|post|pin)\s+)?([A-Z]\d{0,2}|\d{1,2})\b/g;
  const edges = [...report.matchAll(edge)].map(m => [m[1],m[2]]);
  if (edges.length !== 2 || edges.some(([a,b]) => a === b)) return;
  const nodes = new Set(edges.flat());
  if (nodes.size === 2) return {layout:"parallel" as const, edges};
  if (nodes.size === 3 && closedJunction.test(report)) return {layout:"series" as const, edges};
}

export function resistorConnections(report: string) {
  const layouts = new Set<"series" | "parallel">();
  const observations: string[] = [];
  for (const raw of report.split(/(?<=[?!])\s*|[;!]\s*|\.(?!\d)\s*/)) {
    const sentence = raw.trim();
    if (!sentence || sentence.endsWith("?")) continue;
    const relevant = /supply|source|return|feed|current|resistor|resistance|path|junction|branch|series|parallel|connection|terminal|nodes?|ends?|wired|loop|route|clips?/i.test(sentence);
    if (!relevant) continue;
    if (uncertain.test(sentence)) return;
    observations.push(sentence);
    if (/\bin parallel\b|\b(?:both|each|across)[^.;!?]{0,60}\b(?:same|common) (?:two |pair of )?(?:nodes|terminals|posts)\b/i.test(sentence)) layouts.add("parallel");
    if (/\bin series\b/i.test(sentence)) layouts.add("series");
  }
  const statement = observations.join(". ");
  // A common feed alone says nothing about the return. Only reduce parallel
  // branches when the report independently locates both ends on common rails.
  const commonFeed = /\b(?:source positive|positive (?:rail|terminal)|supply feed) (?:splits?|branches?|feeds?)(?: directly)? (?:to |into )?(?:both|two)\b/i.test(statement);
  const commonReturn = /\bboth (?:outlet wires|returns?|branches|elements) (?:return|connect|run) (?:straight|directly) to (?:the )?(?:negative|same return terminal)\b/i.test(statement);
  // Quantified statements bind every described element to both rails. A
  // shared source or common return in isolation is insufficient.
  const commonPair = /\b(?:each|both)\s+(?:\w+\s+){0,3}(?:connect|run|span)s?\s+(?:straight |directly )?(?:from (?:the )?(?:battery |supply )?(?:feed|positive|supply) to (?:the )?(?:return|ground|negative)|between (?:the )?(?:clips?|nodes?|terminals?|posts?) [A-Z]\d* and [A-Z]\d*)\b/i;
  const sharedRails = (commonFeed && commonReturn) || commonPair.test(statement);
  if (sharedRails) layouts.add("parallel");
  const topology = namedConnections(statement);
  if (topology) layouts.add(topology.layout);
  const oneLoop = !/\b(?:split|tap|branch(?:es)?|jumper|parallel)\b/i.test(statement) && /\b(?:a single|one|only one) (?:uninterrupted (?:path|route)|unbranched (?:path|route)|(?:series |unbranched )?loop)\b/i.test(statement);
  if ((singlePath.test(statement) && closedJunction.test(statement)) || oneLoop) layouts.add("series");
  if (/\b(?:also|another|third|additional) (?:wire|branch|load)\b/i.test(statement.replace(/no (?:third|additional) (?:wire|branch|load)\b/gi, ""))) return;
  if (layouts.size !== 1) return;
  return {layout:[...layouts][0], edges:topology?.edges,
    basis:topology ? "NAMED_NODE_PAIRS" : sharedRails ? "COMMON_FEED_AND_RETURN" : singlePath.test(statement) && closedJunction.test(statement) ? "UNBRANCHED_PATH" : "REPORTED_LAYOUT"};
}

export function resistorTopology(report: string) {
  return resistorConnections(report)?.layout;
}

// A supplied resistance rating is not a report that an ohmmeter was used.
// An explicit live test keeps the existing electrical safety route.
export function asksForNetworkResistance(turns: readonly string[]) {
  const text = turns.join(" ");
  const latest = turns.at(-1) ?? "";
  const question = latest.split(/[;!]\s*|\.(?!\d)\s*/).at(-1) || latest;
  const networkQuestion = /\b(?:total|combined|equivalent|network|pair|between|across|end[- ]to[- ]end|external terminals|outside terminals|supply|two free ends)\b/i.test(question);
  return /\b(?:resistors?|resistive (?:elements|loads)|resistances?|ohms?)\b/i.test(text) && networkQuestion &&
    /\b(?:resistance|ohms?|equivalent|(?:pair|network).*present)\b/i.test(question) &&
    !/\b(?:voltage|drop|current|power|each resistor|first resistor|second resistor)\b/i.test(question) &&
    !/ohmmeter|continuity|probe|live circuit|energized circuit|while (?:connected|energized|powered)|meter (?:in|on|set to) (?:ohms|resistance)|measur\w* (?:live|energized)|can i (?:probe|connect|test)|is it safe/i.test(text);
}
