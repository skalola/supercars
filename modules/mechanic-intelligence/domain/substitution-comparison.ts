import { compareInterventionConditions } from "./intervention-result";

const symptom = "(misfire|vibration|rattle|knock|noise|whine|fault|symptom)";
const numberedSite = "cylinders?|injector ports?|sensor ports?|banks?|channels?|positions?|stations?|wheels?";
const sideSite = "(?:(?:front|rear)[ -])?(?:left|right)(?:[ -](?:front|rear))?(?: (?:wheel|corner|side|position))?";
const site = "(?:" + numberedSite.split("|").map(name => name + " #?\\d{1,2}").join("|") + "|" + sideSite + ")";
const location = new RegExp("\\b" + site + "\\b", "gi");
const exchange = /\b(?:swapped|exchanged|interchanged|switched|moved|after (?:swapping|exchanging|interchanging|moving))\b/i;
const observationName = new RegExp("\\b" + symptom + "\\b", "i");
const present = /\b(?:present|appeared|occurred|was at|was on|came from|had|misfired|stayed|remained|moved|shifted|followed|persisted)\b/i;
const absent = /\b(?:absent|no longer|no (?:misfire|vibration|rattle|knock|noise|whine|fault|symptom)|did not (?:misfire|recur)|clear of)\b/i;

function normalizeSite(raw: string) {
  const text = raw.toLowerCase().replace(/#/g, "").replace(/-/g, " ").replace(/\s+/g, " ");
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
  return [...new Set([...expanded.matchAll(location)].map(match => normalizeSite(match[0])))];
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

const comparableCheck = "Have the shop record the same symptom at both locations during an approved retest under the original operating conditions.";

export function substitutionComparison(turns: readonly string[]): { title: string; detail: string; nextChecks: string[] } | undefined {
  const text = turns.join("\n");
  if (!turns.length || turns.length > 8 || text.length > 2200 ||
      /\b(?:if we|if i|what if|(?:would|could|will|never|did not|didn't|didn’t) (?:swap|exchange|interchange|switch|move)|plan(?:ning)? to|ignored|suppose)\b/i.test(text)) return;
  const clauses = text.split(/(?<=[.!?;])\s+|\n+/).map(clause => clause.trim()).filter(Boolean);
  const question = clauses.at(-1) ?? "";
  if (!question.endsWith("?") || !/\b(?:mean|indicate|suggest|show|tell|infer|imply|follow|stayed|isolat\w*|localiz\w*|conclu\w*|confirm|prove|rule out|which|what|why)\b/i.test(question) ||
      /\b(?:safe to|how (?:do|can|should) (?:i|we) (?:swap|move|remove|install)|torque|buy|part number)\b/i.test(question)) return;
  const reports = clauses.filter(clause => !clause.endsWith("?"));
  const changes = reports.flatMap((clause, index) => {
    const match = exchange.exec(clause);
    return match && locations(clause).length === 2 ? [{ clause, index, match }] : [];
  });
  if (!changes.length) return;
  const [change] = changes;
  const pair = locations(change.clause);
  if (pair[0].split(":").slice(0, -1).join(":") !== pair[1].split(":").slice(0, -1).join(":")) return;
  const baseline = reports.slice(0, change.index).flatMap(clause => {
    const named = observationName.exec(clause)?.[0].toLowerCase() ?? (/\bmisfired\b/i.test(clause) ? "misfire" : undefined);
    const sites = locations(clause);
    return named && sites.length === 1 && pair.includes(sites[0]) && present.test(clause) && !absent.test(clause)
      ? [{ clause, named, original: sites[0] }] : [];
  });
  if (baseline.length !== 1) return;
  const [{ clause: before, named, original }] = baseline;
  const destination = pair.find(value => value !== original)!;
  if ((/\b(?:moved|moving)\b/i.test(change.match[0]) ||
      /\bfrom\b.+\bto\b/i.test(change.clause)) && pair[0] !== original) return;
  const retest = reports.slice(change.index + 1);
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

  const article = change.clause.slice(change.match.index + change.match[0].length).split(/\b(?:between|from|left|right|front|rear|cylinders?|banks?|channels?|positions?|stations?|wheels?)\b/i)[0];
  if (changes.length > 1 || /\b(?:and|both|as well as|together)\b/i.test(article) ||
      /\b(?:together|at the same time|replaced|adjusted|cleaned|realigned|repaired|reprogrammed)\b/i.test(change.clause) ||
      reports.some((clause, index) => index !== change.index &&
        /\b(?:replaced|adjusted|cleaned|realigned|repaired|reprogrammed|swapped|exchanged|interchanged|switched|moved)\b/i.test(clause) &&
        !observationName.test(clause))) return {
    title: "The exchange does not isolate an individual component",
    detail: "More than one item changed. A symptom that moves after a combined change can implicate the combination or a disturbed connection.",
    nextChecks: ["Review available one-change-at-a-time observations from an approved comparable test."],
  };

  const outcomes = new Map<string, Set<boolean>>();
  for (const clause of retest) {
    if (!new RegExp("\\b(?:" + named + (named === "misfire" ? "|misfired" : "") + ")\\b", "i").test(clause)) continue;
    if (/\b(?:could|might|may|expected|assumed|guess)\b/i.test(clause)) continue;
    const sites = locations(clause);
    const negative = absent.test(clause);
    const stayed = /\b(?:stayed|remained|persisted)\b/i.test(clause);
    const moved = /\b(?:moved|shifted)\b/i.test(clause);
    if (sites.length === 2 && sites.every(site => pair.includes(site)) &&
        (present.test(clause) || absent.test(clause))) {
      // Two locations in one outcome clause cannot substantiate exclusivity.
      for (const site of sites) outcomes.set(site, new Set([true, false]));
      continue;
    }
    const site = sites.length === 1 ? sites[0] :
      sites.length > 1 ? undefined : /\b(?:other|opposite|destination)\b/i.test(clause) ? destination :
        /\b(?:original|same location|same side)\b/i.test(clause) ? original : undefined;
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
  if (atDestination && a?.size === 1 && a.has(false)) return {
    title: "The symptom followed the moved component",
    detail: "Under the matched retest, the symptom shifted to the recipient location. This narrows the investigation to the moved component or something disturbed with it. It does not establish a specific defect.",
    nextChecks: ["Have the shop independently test the moved component and check its connections using the applicable service procedure."],
  };
  if (atOriginal && b?.size === 1 && b.has(false)) return {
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
