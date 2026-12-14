import { compareInterventionConditions } from "./intervention-result";

const symptom = "(misfire|vibration|rattle|knock|noise|whine|fault|symptom|pull|roughness|pulsation)";
const numberedSite = "cylinders?|injector ports?|sensor ports?|banks?|channels?|positions?|stations?|wheels?";
const sideSite = "(?:(?:front|rear)[ -])?(?:left|right)(?:[ -](?:front|rear))?(?: (?:wheel|corner|side|position))?|LF|RF|LR|RR";
const site = "(?:" + numberedSite.split("|").map(name => name + " #?\\d{1,2}").join("|") + "|" + sideSite + ")";
const location = new RegExp("\\b" + site + "\\b", "gi");
const exchange = /\b(?:swapped|exchanged|interchanged|switched|moved|after (?:swapping|exchanging|interchanging|moving))\b/i;
const observationName = new RegExp("\\b" + symptom + "\\b", "i");
const present = /\b(?:present|appeared|occurred|was at|was on|is at|is on|now at|now on|came from|had|misfired|stayed|remained|moved|shifted|followed|persisted)\b/i;
const observationLocation = new RegExp("\\b" + symptom + " (?:at|in|on|from)\\b", "i");
const absent = /\b(?:absent|gone|disappeared|vanished|no longer|no (?:misfire|vibration|rattle|knock|noise|whine|fault|symptom)|did(?: not|n't|n’t) (?:misfire|recur|return)|could(?: not|n't|n’t) reproduce|clear of)\b/i;

function normalizeSite(raw: string) {
  const text = raw.toLowerCase().replace(/#/g, "").replace(/-/g, " ").replace(/\s+/g, " ");
  const abbreviations: Record<string, string> = { lf: "front:left", rf: "front:right", lr: "rear:left", rr: "rear:right" };
  const abbreviated = abbreviations[text];
  if (abbreviated) return abbreviated;
  const numbered = /^(.*) (\d+)$/.exec(text);
  if (numbered) return numbered[1].replace(/s$/, "") + ":" + Number(numbered[2]);
  const side = text.match(/\b(?:left|right)\b/)?.[0];
  const axle = text.match(/\b(?:front|rear)\b/)?.[0];
  return [axle, side].filter(Boolean).join(":");
}

function locations(clause: string) {
  // In an exchange report, a plural location may govern both numbers.
  const expanded = clause.replace(new RegExp("\\b(" + numberedSite + ") #?(\\d{1,2})\\s+(?:and|with|to)\\s+#?(\\d{1,2})\\b", "gi"),
    "$1 $2 and $1 $3");
  const matches = [...new Set([...expanded.matchAll(location)].filter(match =>
    !/\b(?:was|is|has|had|have) $/i.test(expanded.slice(0, match.index)) || !/^left$/i.test(match[0]),
  ).map(match => normalizeSite(match[0])))];
  const axles = new Set(matches.filter(value => /^(?:front|rear):/.test(value)).map(value => value.split(":")[0]));
  return axles.size === 1 ? [...new Set(matches.map(value =>
    /^(?:left|right)$/.test(value) ? [...axles][0] + ":" + value : value))] : matches;
}

function conditions(clause: string) {
  const point: Record<string, string> = {};
  const rpm = [...new Set([...clause.matchAll(/\b(\d+(?:\.\d+)?)\s*rpm\b/gi)].map(match => String(Number(match[1]))))];
  if (rpm.length === 1) point.rpm = rpm[0];
  if (rpm.length > 1) return null;
  const speed = [...new Set([...clause.matchAll(/\b(\d+(?:\.\d+)?)\s*(mph|km\/h|kph)\b/gi)].map(match =>
    String(Number(match[1]) * (match[2].toLowerCase() === "mph" ? 1.609344 : 1))))];
  if (speed.length === 1) point.speed = speed[0];
  if (speed.length > 1) return null;
  for (const [axis, pattern] of [
    ["temperature", /\b(cold|warm|hot)\b/gi],
    ["operation", /\b(idle|cranking|cruise|acceleration)\b/gi],
    ["load", /\b(no load|unloaded|light load|full load|under load|loaded)\b/gi],
  ] as const) {
    const values = [...new Set([...clause.matchAll(pattern)].map(match =>
      match[0].toLowerCase().replace(/^no load$/, "unloaded").replace(/^under load$/, "loaded")))];
    if (values.length === 1) point[axis] = values[0];
    if (values.length > 1) return null;
  }
  return point;
}

// Preserve condition phrases and split only at a new event or an explicit
// second outcome. A location or measurement alone does not create an episode.
function reportClauses(text: string) {
  return text.split(/(?<=[.!?;])\s+|\n+|,\s*(?=(?:(?:and|but)\s+)?(?:then\b|after\b|before\b|what\b|which\b|(?:i|we|the shop|the technician)\s+(?:swapped|exchanged|interchanged|switched|moved|replaced|adjusted)\b|(?:the\s+)?(?:misfire|vibration|rattle|knock|noise|whine|fault|symptom|pull|roughness|pulsation)\b))|\s+(?=(?:and|but)\s+(?:the\s+)?(?:misfire|vibration|rattle|knock|noise|whine|fault|symptom|pull|roughness|pulsation)\s+(?:was|is|moved|shifted|stayed|followed|disappeared)\b)|\s+(?=(?:and\s+)?then\s+(?:(?:i|we|the shop|the technician)\s+)?(?:swapped|exchanged|interchanged|switched|moved|retested)\b)/i)
    .map(clause => clause.trim().replace(/^then\s+/i, "")).filter(Boolean);
}

const comparableCheck = "Have the shop record the same symptom at both locations during an approved retest under the original operating conditions.";

export function substitutionComparison(turns: readonly string[]): { title: string; detail: string; nextChecks: string[] } | undefined {
  const text = turns.join("\n");
  if (!turns.length || turns.length > 8 || text.length > 2200 ||
      /\b(?:if we|if i|what if|(?:would|could|will|never|did not|didn't|didn’t) (?:swap|exchange|interchange|switch|move)|plan(?:ning)? to|ignored|suppose)\b/i.test(text)) return;
  const clauses = reportClauses(text);
  const question = clauses.at(-1) ?? "";
  if (!question.endsWith("?") || !/\b(?:mean|indicate|suggest|show|tell|infer|imply|follow|stayed|isolat\w*|localiz\w*|conclu\w*|confirm|prove|rule out|which|what|why)\b/i.test(question) ||
      /\b(?:safe to|how (?:do|can|should) (?:i|we) (?:swap|move|remove|install)|torque|buy|part number)\b/i.test(question)) return;
  const reports = clauses.filter(clause => !clause.endsWith("?"));
  const changes = reports.flatMap((clause, index) => {
    const match = exchange.exec(clause);
    const pair = locations(clause);
    const sideToSide = pair.length === 0 && /\bside[- ]to[- ]side\b/i.test(clause);
    return match && (pair.length === 2 || sideToSide) ? [{ clause, index, match, pair }] : [];
  });
  if (!changes.length) return;
  const [change] = changes;
  const { pair } = change;
  const baseline = reports.slice(0, change.index).flatMap(clause => {
    const named = observationName.exec(clause)?.[0].toLowerCase() ?? (/\bmisfired\b/i.test(clause) ? "misfire" : undefined);
    const sites = locations(clause);
    return named && sites.length === 1 && (!pair.length || pair.includes(sites[0])) &&
      (present.test(clause) || observationLocation.test(clause)) && !absent.test(clause)
      ? [{ clause, named, original: sites[0] }] : [];
  });
  if (baseline.length !== 1) return;
  const [{ clause: before, named, original }] = baseline;
  if (!pair.length) {
    if (!/(?:^|:)(?:left|right)$/.test(original)) return;
    pair.push(original, original.endsWith("left") ? original.replace(/left$/, "right") : original.replace(/right$/, "left"));
  }
  if (pair[0].split(":").slice(0, -1).join(":") !== pair[1].split(":").slice(0, -1).join(":")) return;
  const destination = pair.find(value => value !== original)!;
  if ((/\b(?:moved|moving)\b/i.test(change.match[0]) ||
      /\bfrom\b.+\bto\b/i.test(change.clause)) && pair[0] !== original) return;
  const retest = reports.slice(change.index + 1);
  if (retest.some(clause => /\b(?:different (?:vehicle|car|truck|unit|assembly|test article)|another (?:vehicle|car|truck|unit)|on a separate vehicle|from a different job)\b/i.test(clause))) return {
    title: "The substitution does not link the original and retested assemblies",
    detail: "The reports do not establish an exchange and retest in one investigation on the same assembly.",
    nextChecks: [comparableCheck],
  };
  const beforePoint = conditions(before);
  const retestPoint = conditions(retest.join(" "));
  const same = /\b(?:same|identical|matched|comparable) (?:operating )?(?:conditions|point)\b/i.test(retest.join(" "));
  const different = /\b(?:different|changed|unmatched|unlike|higher|lower|heavier|lighter) (?:operating )?(?:conditions|load|temperature|speed|rpm|gear|operating point)\b|\b(?:not (?:the )?(?:same|comparable|matched)|instead of)\b/i.test(retest.join(" "));
  const comparison = beforePoint && retestPoint
    ? compareInterventionConditions({ baseline: beforePoint, retest: retestPoint }) : "incomparable";
  if (different || comparison === "incomparable" || (!same && comparison === "missing")) return {
    title: "The retest conditions do not establish a comparable substitution",
    detail: "Keep the original and retest conditions separate. Until the same operating point is established, the location of the symptom cannot isolate the moved component or the original location.",
    nextChecks: [comparableCheck],
  };

  const article = change.clause.slice(change.match.index + change.match[0].length)
    .split(/\b(?:between|from|side[- ]to[- ]side)\b/i)[0].split(location)[0].trim().replace(/^(?:the|an?)\s+/i, "");
  const articleName = article.replace(/s$/i, "").toLowerCase();
  const followsArticle = articleName && /^[a-z -]+$/.test(articleName) ?
    new RegExp("\\bfollowed (?:the )?" + articleName + "\\b", "i") : undefined;
  if (changes.length > 1 || /\b(?:and|both|as well as|together)\b/i.test(article) ||
      /\b(?:together|at the same time|replaced|adjusted|cleaned|realigned|repaired|reprogrammed)\b/i.test(change.clause) ||
      reports.some((clause, index) => index !== change.index &&
        /\b(?:replaced|adjusted|cleaned|realigned|repaired|reprogrammed|swapped|exchanged|interchanged|switched|moved)\b/i.test(clause) &&
        !observationName.test(clause) && !/^(?:(?:and|but|then)\s+)?it\s+(?:moved|shifted|stayed|followed)\b/i.test(clause))) return {
    title: "The exchange does not isolate an individual component",
    detail: "More than one item changed. A symptom that moves after a combined change can implicate the combination or a disturbed connection.",
    nextChecks: ["Review available one-change-at-a-time observations from an approved comparable test."],
  };

  const outcomes = new Map<string, Set<boolean>>();
  let symptomAbsentOnRetest = false;
  for (const clause of retest) {
    const namedOutcome = new RegExp("\\b(?:" + named + (named === "misfire" ? "|misfired" : "") + ")\\b", "i").test(clause);
    const unambiguousPronoun = /^\s*(?:(?:and|but|then)\s+)?it\s+(?:stayed|remained|moved|shifted|followed|disappeared|vanished|was (?:absent|gone))\b/i.test(clause) &&
      !retest.some(report => [...report.matchAll(new RegExp("\\b" + symptom + "\\b", "gi"))].some(match => match[0].toLowerCase() !== named));
    if (!namedOutcome && !unambiguousPronoun) continue;
    if (/\b(?:could|might|may|expected|assumed|guess)\b/i.test(clause)) continue;
    const sites = locations(clause);
    const negative = absent.test(clause);
    const stayed = /\b(?:stayed|remained|persisted)\b/i.test(clause);
    const moved = /\b(?:moved|shifted|followed)\b/i.test(clause);
    if (!sites.length && negative && !/\b(?:other|opposite|destination|new (?:site|side|location|position)|original|old (?:site|side|location|position)|same location|same side)\b/i.test(clause))
      symptomAbsentOnRetest = true;
    if (sites.length === 2 && sites.every(site => pair.includes(site)) &&
        (present.test(clause) || absent.test(clause))) {
      // Two locations in one outcome clause cannot substantiate exclusivity.
      for (const site of sites) outcomes.set(site, new Set([true, false]));
      continue;
    }
    const namesDestination = /\b(?:other|opposite|destination|new (?:site|side|location|position))\b|\bfollowed (?:it|the (?:exchanged|moved|swapped) [a-z-]+)\b/i.test(clause) ||
      followsArticle?.test(clause);
    const namesOriginal = /\b(?:original|old (?:site|side|location|position)|same location|same side)\b/i.test(clause);
    const site = sites.length === 1 ? sites[0] :
      sites.length > 1 || namesDestination && namesOriginal ? undefined :
        namesDestination ? destination : namesOriginal ? original : undefined;
    if (!site || !pair.includes(site) || (!negative && !present.test(clause))) continue;
    const values = outcomes.get(site) ?? new Set();
    values.add(!negative);
    outcomes.set(site, values);
    const other = moved && !negative && site === destination ? original :
      stayed && !negative && site === original ? destination : undefined;
    if (other) {
      const otherValues = outcomes.get(other) ?? new Set();
      otherValues.add(false);
      outcomes.set(other, otherValues);
    }
  }
  const a = outcomes.get(original);
  const b = outcomes.get(destination);
  const atOriginal = a?.has(true) && !a.has(false);
  const atDestination = b?.has(true) && !b.has(false);
  if ((symptomAbsentOnRetest && !a?.has(true) && !b?.has(true)) ||
      (a?.size === 1 && a.has(false) && b?.size === 1 && b.has(false))) return {
    title: "The symptom was not reproduced in the comparable retest",
    detail: "The absence is an observed retest outcome. It cannot distinguish whether the exchange affected the symptom or whether the symptom failed to recur for another reason.",
    nextChecks: ["Review additional comparable observations before attributing the change to either position or the moved component."],
  };
  if (!symptomAbsentOnRetest && atDestination && a?.size === 1 && a.has(false)) return {
    title: "The symptom followed the moved component",
    detail: "Under the matched retest, the symptom shifted to the recipient location. This narrows the investigation to the moved component or something disturbed with it. It does not establish a specific defect.",
    nextChecks: ["Have the shop independently test the moved component and check its connections using the applicable service procedure."],
  };
  if (!symptomAbsentOnRetest && atOriginal && b?.size === 1 && b.has(false)) return {
    title: "The symptom stayed at the original location",
    detail: "The comparable retest favors a location-specific cause, such as the local connection, supply, mounting, or underlying mechanism. The result does not certify the moved component.",
    nextChecks: ["Have the shop compare location-specific inputs and connections at the affected and unaffected positions under the original test conditions."],
  };
  return {
    title: "The substitution outcome is inconclusive",
    detail: "The report does not establish that the same symptom was exclusive to either of the two locations after the change.",
    nextChecks: [comparableCheck],
  };
}
