import { compareInterventionConditions } from "./intervention-result";
import { changedConditionAxes, conditionAxes, conditions, hasMatchedNamedAxes, referredAxes, unrecordedAxes } from "./substitution-conditions";
import { coordinatedSites, exchange, exclusiveLocation, location, normalizeSiteAbbreviations, reciprocalExchange, siteResolver, sitesWithExchangeRoles } from "./substitution-site-evidence";

const reportQuantity = "(?:angle|position|speed|pressure|flow|temperature|voltage|current|frequency|torque)";
const signalLoss = "(?:dropouts?|signal (?:loss|dropouts?|dropped out|cut out|cuts? out)|(?:lost|loses?) (?:the )?signal|" +
  "(?:lost|dropped) (?:(?:the|its) )?" + reportQuantity + " (?:report|reading|signal|data|feedback)|" +
  "stopped reporting (?:(?:the|its) )?" + reportQuantity + ")";
const audibleSymptom = "rattle|knock|noise|whine|chirp|squeal|buzz|hum|click(?:ing)?";
const interruption = "cut[- ]?outs?|cuts? out|interruptions?|quits?|stopped (?:working|responding|running)";
const variation = "fluctuat(?:ion|ions|ed|es|ing)|oscillat(?:ion|ions|ed|es|ing)|jump(?:ed|s) up and down";
const symptom = "(misfire|vibration|" + audibleSymptom + "|rattled|hummed|buzz(?:ed|es)|squealed|chirped|dim(?:med|ming)?|dark|fault|symptom|pull|roughness|pulsation|pulses?|hesitat(?:ed|es|ion)|" + signalLoss + "|" + interruption + "|" + variation + ")";
const observationName = new RegExp("\\b" + symptom + "\\b", "i");
const reportVerb = "show(?:ed|s)|record(?:ed|s)|observed|produced|detected|logged|heard|had|made|contains?|captured|saw|noted|registered";
const present = new RegExp("\\b(?:" + reportVerb + "|gave|yielded|there(?: is| was|['’]s)|registers?|counts?|counted|rises?|rose|increases?|increased|reports?|reported|present|appeared|occurred|puts? (?:the |those )?|was at|was on|is at|is on|now at|now on|came from|misfired|stayed|remained|moved|shifted|follows?|followed|persisted|audible|hesitated|dropped|stopped reporting|lost|rattled|hummed|buzz(?:ed|es)|squealed|chirped|(?:was|is) (?:still )?(?:dim|dark)|" + interruption + "|" + variation + ")\\b", "i");
const observationLocation = new RegExp("\\b" + symptom + " (?:at|in|on|from)\\b", "i");
const absent = new RegExp("\\b(?:absent|gone|disappeared|vanished|no longer|no " + symptom +
  "|did(?: not|n't|n’t) (?:misfire|recur|return|drop out|cut out)|could(?: not|n't|n’t) reproduce|clear of)\\b", "i");
const outcomeNotRecorded = /\b(?:not (?:checked|recorded|observed|inspected|measured|logged|sampled)|no (?:reading|record|observation|log|measurement|sample)|(?:field|entry|column|reading) (?:is |was |remains? )?(?:blank|missing|unknown))\b/i;
const routineNegative = /\b(?:stayed|remained|read|ran|operated|tested) (?:normally|normal)\b/i;
const intervention = /\b(?:swapped|exchanged|interchanged|switched|moved|replaced|adjusted|cleaned|realigned|repaired|reprogrammed)\b/i;
const plannedExchange = /\b(?:if we|if i|what if|(?:would|could|will|never|did not|didn't|didn’t) (?:swap|exchange|interchange|switch|move)|plan(?:ning)? to|(?:intend|intended|about|going) to (?:swap|exchange|interchange|switch|move)|ignored|suppose)\b/i;
const unperformedExchange = /\b(?:(?:not|never) (?:actually |yet )?(?:swapped|exchanged|interchanged|switched|traded|moved)|(?:would|could|might|should|may|will) (?:not )?be (?:swapped|exchanged|interchanged|switched|traded|moved)|(?:was|were) (?:scheduled |intended |supposed )?to be (?:swapped|exchanged|interchanged|switched|traded|moved))\b/i;
const reportedObservation = new RegExp("\\b(?:" + reportVerb + ")\\s+(?:(?:a|an|the|its|that)\\s+)?(?:(?:same|identical)\\s+)?" +
  "([a-z][a-z-]*(?:\\s+[a-z][a-z-]*){0,4}?)(?=\\s+(?:at|on|in|from|under|during|while|and|but|with)\\b|[.,;!?]|$)", "i");

function symptomKind(text: string) {
  const observedPhrase = reportedObservation.exec(text)?.[1].toLowerCase();
  const match = (observedPhrase && observationName.exec(observedPhrase)?.[0] || observationName.exec(text)?.[0])?.toLowerCase();
  // A reported noun phrase can name an observation outside the built-in
  // symptom vocabulary. Require a concrete affirmative report, not a state,
  // a location, a transfer, or a pronoun alone.
  const reportName = observedPhrase && !/^(?:at|on|in|from|under|during|while|with)\b/i.test(observedPhrase)
    ? observedPhrase.trim().replace(/^(?:sharp|brief|intermittent|repeated|sudden|faint|loud)\s+/i, "")
      .replace(/\b(?:stalling|stall(?:ed|s)?)$/, "stall")
    : undefined;
  const openPhrase = reportName && /\s/.test(reportName) &&
    !/\b(?:not|no|nothing|reading|conditions?|swap|exchange|transfer|there|it|same)\b/i.test(reportName)
    ? reportName : undefined;
  if (openPhrase && !observationName.test(observedPhrase ?? "")) return openPhrase;
  if (!match && reportName && !/\s/.test(reportName) &&
      !/^(?:it|none|nothing|this|that|there|normal|something|them|both|only|one|two)$/i.test(reportName)) return reportName;
  if (!match) return /\bmisfired\b/i.test(text) ? "misfire" : undefined;
  if (new RegExp("^" + signalLoss + "$", "i").test(match)) return "signal loss";
  if (match.startsWith("hesitat")) return "hesitation";
  if (/^pulses?$/.test(match)) return "pulse";
  if (new RegExp("^" + interruption + "$", "i").test(match)) return "interruption";
  if (new RegExp("^" + variation + "$", "i").test(match)) return "variation";
  if (/^dim/.test(match)) return "dim";
  if (match === "buzzes") return "buzz";
  const verb = /^(rattl|humm|buzz|squeal|chirp)ed$/.exec(match)?.[1];
  if (verb) return verb === "rattl" ? "rattle" : verb === "humm" ? "hum" : verb;
  return match === "clicking" ? "click" : match;
}

function repeatsObservation(text: string, named: string) {
  if (symptomKind(text) === named) return true;
  // Match uncommon, explicitly reported observation phrases without
  // reducing them to a generic last word such as signal or reading.
  return /^[a-z-]+(?: [a-z-]+)+$/.test(named) &&
    new RegExp("\\b" + named + "\\b", "i").test(text);
}

function absentAtSite(text: string, named: string) {
  const missingNamedObservation = /^[a-z-]+(?: [a-z-]+)*$/.test(named) &&
    new RegExp("\\b(?:no|without) (?:(?:any|the|sign of) )?" + named + "\\b", "i").test(text);
  return absent.test(text) ||
    missingNamedObservation ||
    /\b(?:record(?:ed|s)|log(?:ged|s)|show(?:ed|s)|report(?:ed|s)|observed|captured|had) none\b|\b(?:stayed|remained|was) clear\b/i.test(text) ||
    /\b(?:did(?: not|n't|n’t)|never) (?:show|record|observe|report|have) it\b/i.test(text) ||
    new RegExp("^(?:" + audibleSymptom + ")$", "i").test(named) &&
      /\b(?:(?:stayed|remained|was|is|sounded) (?:quiet|silent|smooth|clean)|(?:not|never) (?:audible|heard))\b/i.test(text) ||
    named === "signal loss" && /\bsignal (?:held|remained (?:present|steady)|stayed (?:present|steady))\b/i.test(text) ||
    named === "interruption" && /\b(?:ran|operated|responded) (?:through|throughout|for) (?:the )?(?:full |entire )?(?:test|run|cycle)\b|\b(?:ran|operated) without interruption\b/i.test(text) ||
    named === "variation" && /\b(?:recorded|showed|observed|had) (?:a )?steady (?:reading|signal|value)|\b(?:reading|signal|value) (?:stayed|remained) steady\b/i.test(text);
}

function describesSymptomMovement(clause: string, match: RegExpExecArray) {
  return /^(?:(?:and|but)\s+)?(?:the\s+)?it\s*$/i.test(clause.slice(0, match.index).trim()) ||
    symptomKind(clause.slice(0, match.index)) !== undefined && /^moved$/i.test(match[0]) &&
    !/\b(?:i|we|they|the (?:shop|technician|mechanic))\s*$/i.test(clause.slice(0, match.index));
}

// Preserve condition phrases and split only at a new event or an explicit
// second outcome. A location or measurement alone does not create an episode.
function reportClauses(text: string) {
  return text.split(/(?<=[.!?;])\s+|\n+|,\s*(?=(?:(?:and|but)\s+)?(?:then\b|after\b|before\b|what\b|which\b|(?:i|we|the shop|the technician)\s+(?:swapped|exchanged|interchanged|switched|moved|replaced|adjusted)\b|(?:the\s+)?(?:misfire|vibration|rattle|knock|noise|whine|fault|symptom|pull|roughness|pulsation)\b))|\s+(?=(?:and|but)\s+(?:the\s+)?(?:misfire|vibration|rattle|knock|noise|whine|fault|symptom|pull|roughness|pulsation)\s+(?:was|is|moved|shifted|stayed|followed|disappeared)\b)|(?<!\bwere)(?<!\bwas)(?<!\bbeen)(?<!\bhad)(?<!\bhas)\s+(?=(?:and\s+)?then\s+(?:(?:i|we|the shop|the technician)\s+)?(?:swapped|exchanged|interchanged|switched|moved|retested)\b)/i)
    .map(clause => clause.trim().replace(/^then\s+/i, "")).filter(Boolean);
}

const comparableCheck = "Have the shop record the same symptom at both locations during an approved retest under the original operating conditions.";
function phenomenonIdentity(text: string) {
  const phenomenon = observationName.exec(text);
  if (!phenomenon) return;
  // A reported signal's physical quantity can distinguish it from another
  // symptom of the same shape, even when both sites use the same generic noun.
  return /\b((?:[a-z]+-)*(?:flow|pressure|temperature|position|speed|voltage|current|torque|force|frequency|angle))\s+$/i
    .exec(text.slice(0, phenomenon.index))?.[1].toLowerCase() ??
    new RegExp("\\b(" + reportQuantity + ")\\b", "i").exec(phenomenon[0])?.[1].toLowerCase();
}

function linkedOutcomePronoun(text: string) {
  return /(?:^\s*(?:(?:and|but|then)\s+)?|\b(?:notes?|reports?|says?) (?:that )?)it (?:stayed|remained|moved|shifted|followed|disappeared|vanished|was (?:absent|gone))\b/i.test(text) ||
    /\b(?:record(?:s|ed)?|log(?:s|ged)?|observ(?:e|es|ed)|show(?:s|ed)?|report(?:s|ed)?) it (?:at|on|in)\b/i.test(text);
}

export function substitutionComparison(turns: readonly string[]): { title: string; detail: string; nextChecks: string[] } | undefined {
  const text = normalizeSiteAbbreviations(turns.join("\n")).replace(/(\d),(?=\d{3}\b)/g, "$1");
  if (!turns.length || turns.length > 8 || text.length > 2200 ||
      (plannedExchange.test(text) || unperformedExchange.test(text))) return;
  const clauses = reportClauses(text);
  const question = clauses.at(-1) ?? "";
  if (!question.endsWith("?") || !/\b(?:identif\w*|implicat\w*|distinguish\w*|cause|support\w*|evidence|mean|indicate|suggest|show|tell|infer|imply|follow\w*|track\w*|stayed|isolat\w*|localiz\w*|locat\w*|narrow\w*|conclu\w*|establish|confirm|prove|rule out|point(?:s|ed)? (?:to|at|toward)|which|what|why)\b/i.test(question) ||
      /\b(?:safe to|how (?:do|can|should) (?:i|we) (?:swap|move|remove|install)|torque|buy|part number)\b/i.test(question)) return;
  const reports = clauses.filter(clause => !clause.endsWith("?"));
  const events = reports.filter(clause => exchange.test(clause) && /\b(?:swapped|exchanged|interchanged|traded|moved)\b/i.test(clause));
  if (events.length === 1) {
    const action = reports.indexOf(events[0]);
    const explicitlyEarlier = reports.slice(action + 1).filter(clause =>
      /^\s*(?:before|prior to) (?:the|that) (?:swap|exchange|transfer|interchange)\b/i.test(clause));
    if (explicitlyEarlier.length) {
      reports.splice(action + 1, reports.length, ...reports.slice(action + 1).filter(clause => !explicitlyEarlier.includes(clause)));
      reports.splice(action, 0, ...explicitlyEarlier);
    }
  }
  const resolve = siteResolver(reports);
  if (reports.some(clause => /\bdonor (?:[a-z-]+ ){0,3}(?:assembly|fixture|rig|unit)\b/i.test(clause) &&
      /\b(?:put|placed|installed|tested|transferred|moved)\b/i.test(clause) &&
      /\b(?:unrelated|different (?:load|travel|stops?|control|calibration|configuration|operating)|not comparable)\b/i.test(clause))) return {
    title: "The donor test does not establish performance in the installed assembly",
    detail: "The response was observed in the donor setup. Different geometry, loads, travel or control settings can change the response. Success there cannot rule out a fault in the component under its original conditions.",
    nextChecks: ["Compare actual travel and delivered input in the original or independently established equivalent assembly under its required test conditions."],
  };
  if (/\bno (?:exchange|swap|transfer|interchange) (?:was performed|has (?:occurred|taken place)|was made|occurred)\b/i.test(text) &&
      observationName.test(text) && !reports.some(report => exchange.test(report))) return {
    title: "No completed transfer is documented",
    detail: "A proposed exchange or predicted outcome cannot show that the symptom followed an item or remained at its original location.",
    nextChecks: [comparableCheck],
  };
  const documentedTransfer = reports.findIndex(clause => exchange.test(clause) ||
    /\b(?:record(?:s|ed)|document(?:s|ed)|shows?) (?:a|the) (?:swap|exchange|transfer|interchange)\b/i.test(clause));
  if (documentedTransfer >= 0 && reports.slice(documentedTransfer + 1).some(clause =>
    /\b(?:different (?:vehicle|car|truck|unit|assembly|test article)|another (?:vehicle|car|truck|unit)|on a separate vehicle|from a different job)\b/i.test(clause) &&
    !/\b(?:not|never|no) (?:from |for |on )?(?:a )?(?:different|another|separate)\b/i.test(clause))) return {
    title: "The substitution does not link the original and retested assemblies",
    detail: "Matching position labels across different assemblies do not establish an exchange and retest in one investigation on the same assembly.",
    nextChecks: ["Use the work order and retest record for the same vehicle or test assembly before comparing the two sites."],
  };
  const changes = reports.flatMap((clause, index) => {
    const match = exchange.exec(clause);
    if (match && describesSymptomMovement(clause, match)) return [];
    const pair = resolve(clause);
    if (match && !pair.length && /\b(?:swapped|exchanged|interchanged|traded) (?:both|(?:the )?two)\b/i.test(clause) &&
        /\b(?:on|across) (?:that|the same) axle\b/i.test(clause)) {
      const priorSides = resolve(reports[index - 1] ?? "");
      if (priorSides.length === 1 && /^(?:front|rear):(?:left|right)$/.test(priorSides[0])) {
        const side = priorSides[0];
        pair.push(side, side.endsWith(":left") ? side.replace(/:left$/, ":right") : side.replace(/:right$/, ":left"));
      }
    }
    if (match && pair.length === 0 && (reciprocalExchange.test(clause) ||
        /\b(?:traded|exchanged|swapped) (?:their )?(?:channels|positions|stations|ports|sites|locations)\b/i.test(clause))) {
      const previous = resolve(reports[index - 1] ?? "");
      if (previous.length === 2) pair.push(...previous);
    }
    if (match && pair.length === 1 && /\b(?:moved|transferred) (?:that|the original) [^.;!?]{1,45}\bto\b[^.;!?]{1,35}\b(?:and|then)\s+(?:moved|returned|transferred)\b[^.;!?]{1,45}\bback\b/i.test(clause)) {
      const priorSite = resolve(reports[index - 1] ?? "");
      if (priorSite.length === 1 && priorSite[0] !== pair[0]) pair.unshift(priorSite[0]);
    }
    // A possessive transfer may have a single explicit destination. Resolve
    // its source only against a unique, immediately preceding observation.
    if (match && pair.length === 1 && index > 0 &&
        /\b(?:its|that (?:site|position|side|location|cylinder|channel)'s)\b.+\b(?:to|with|into)\b/i.test(clause.slice(match.index))) {
      const prior = reports[index - 1];
      const source = resolve(prior);
      const priorSymptom = symptomKind(prior);
      if (source.length === 1 && source[0] !== pair[0] && priorSymptom &&
          !absentAtSite(prior, priorSymptom) && !/\b(?:another|other|different)\b/i.test(clause))
        pair.unshift(source[0]);
    }
    const sideToSide = pair.length === 0 && /\b(?:side[- ]to[- ]side|to (?:the )?opposite sides)\b/i.test(clause);
    return match && (pair.length === 2 || sideToSide) ? [{ clause, index, match, pair }] : [];
  });
  if (!changes.length) {
    const index = reports.findIndex(clause => /\b(?:exchanged|swapped|interchanged|switched)\b/i.test(clause) &&
      /\b(?:between (?:\w+ )?(?:channels|positions|stations|ports|sites|locations|stops)|(?:exchanged|swapped|interchanged|switched) (?:both|(?:the )?two)\s+[\w-]+)\b/i.test(clause));
    const passiveIndex = reports.findIndex((clause, i) => {
      const item = /\b([a-z-]+s) were (?:then |subsequently |later )?(?:exchanged|swapped|interchanged|switched)\b/i.exec(clause)?.[1];
      return item && new RegExp("\\b(?:two|both) (?:[a-z-]+ ){0,4}" + item + "\\b", "i").test(reports.slice(Math.max(0, i - 2), i + 1).join(" "));
    });
    const pluralIndex = reports.findIndex(clause => /\b(?:exchanged|swapped|interchanged|switched) (?:the |their )?(?:[a-z-]+ ){0,3}[a-z-]+s(?=\s*(?:[,.;!?]|$))/i.test(clause));
    const reciprocalIndex = index >= 0 ? index : passiveIndex >= 0 ? passiveIndex :
      pluralIndex >= 0 ? pluralIndex : reports.findIndex(clause => reciprocalExchange.test(clause));
    const unnamedExchangeIndex = reports.findIndex(clause =>
      /\b[a-z-]+s were (?:then |subsequently |later )?(?:exchanged|swapped|interchanged|switched)\b/i.test(clause));
    const reportedIndex = reciprocalIndex >= 0 ? reciprocalIndex : unnamedExchangeIndex;
    if (reportedIndex < 1) return;
    const before = reports.slice(0, reportedIndex).find(clause => symptomKind(clause) && present.test(clause));
    if (!before || absent.test(before)) return;
    const retest = reports.slice(reportedIndex + 1);
    const after = retest.find(clause => repeatsObservation(clause, symptomKind(before)!) &&
      present.test(clause) && !/\b(?:might|could|expected|assumed)\b/i.test(clause));
    if (!after) return;
    const changed = changedConditionAxes(reports.slice(0, reportedIndex).join(" "), retest.join(" "));
    if (changed.length) return {
      title: "The retest conditions do not establish a comparable substitution",
      detail: "Changed conditions: " + changed.join(", ") + ". The retest cannot distinguish location from a transferred component when the operating point changed.",
      nextChecks: [comparableCheck],
    };
    const retestNamed = symptomKind(before)!;
    const sameRun = /\b(?:same|that) (?:run|repeat|test|retest|capture)\b/i.test(retest.join(" "));
    const reportsOtherPhenomenon = retest.some(clause => symptomKind(clause) && symptomKind(clause) !== retestNamed);
    const reportedSites = new Set(retest.flatMap(clause => (coordinatedSites(clause, resolve) ?? [clause]).flatMap(part => {
      const sites = resolve(part);
      return sites.length === 1 && !absentAtSite(part, retestNamed) &&
        (repeatsObservation(part, retestNamed) || !reportsOtherPhenomenon && linkedOutcomePronoun(part)) ? sites : [];
    })));
    const missingConditions = [...new Set(retest.flatMap(clause => [...clause.matchAll(unrecordedAxes)]
      .map(match => match[1].toLowerCase())))];
    return {
      title: "The substitution outcome is inconclusive",
      detail: (sameRun && reportedSites.size > 1
        ? "The reports place the same symptom at different sites in the same retest. They do not establish an exclusive location or whether it followed the exchanged item."
        : "The symptom is reported again, but the exchange and retest do not identify its site before and after the change or establish the result at the other site.") +
        (missingConditions.length ? " Unrecorded retest conditions include " + missingConditions.join(", ") + "." : ""),
      nextChecks: ["Record the source and destination of the exchanged components and check that same symptom at both labeled sites under the original conditions." +
        (missingConditions.length ? " Record " + missingConditions.join(", ") + " during the retest." : "")],
    };
  }
  const [change] = changes;
  const { pair } = change;
  const coordinatedChange = /\b(?:also|and|then) (?:repaired|adjusted|corrected|replaced|realigned|cleaned|reprogrammed)\b/i.test(change.clause);
  if (coordinatedChange && reports.slice(change.index + 1).some(clause =>
      /\bfollows? (?:the |its )?(?:original |moved |exchanged |transferred )?[^.;!?]{0,50}\b(?:assembly|unit|module)\b/i.test(clause))) return {
    title: "The symptom was reported at the moved assembly",
    detail: "The observation favors the moved assembly over its original mounting location in this test. The additional adjustment limits attribution, and the comparison cannot distinguish individual parts within the assembly.",
    nextChecks: ["Review independent inspections or an approved repeat that preserves the same conditions and changes only one factor."],
  };
  if (coordinatedChange) return {
    title: "The exchange does not isolate an individual change",
    detail: "The exchange and another intervention were completed before the same retest. An improved result cannot tell which change, or whether both together, restored function.",
    nextChecks: ["Look for an intermediate observation or compare one change at a time in an approved, matched test."],
  };
  const baseline = reports.slice(0, change.index).flatMap(clause => coordinatedSites(clause, resolve) ?? [clause]).flatMap(clause => {
    const named = symptomKind(clause);
    const sites = resolve(clause);
    return named && sites.length === 1 && (!pair.length || pair.includes(sites[0])) &&
      (present.test(clause) || observationLocation.test(clause)) && !absentAtSite(clause, named)
      ? [{ clause, named, original: sites[0] }] : [];
  });
  if (baseline.length !== 1) return;
  const [{ named, original, clause: originalObservation }] = baseline;
  const originalPhenomenon = phenomenonIdentity(originalObservation);
  if (!pair.length) {
    if (!/(?:^|:)(?:left|right)$/.test(original)) return;
    pair.push(original, original.endsWith("left") ? original.replace(/left$/, "right") : original.replace(/right$/, "left"));
  }
  if (pair[0].split(":").slice(0, -1).join(":") !== pair[1].split(":").slice(0, -1).join(":")) return;
  const destination = pair.find(value => value !== original)!;
  if ((/\b(?:moved|moving)\b/i.test(change.match[0]) ||
      /\bfrom\b.+\bto\b/i.test(change.clause)) && pair[0] !== original) return;
  const retest = reports.slice(change.index + 1);
  const resolveRetest = (clause: string) => sitesWithExchangeRoles(clause, resolve(clause), original, destination);
  const beforeText = reports.slice(0, change.index).join(" ");
  const retestText = retest.join(" ");
  const beforePoint = conditions(beforeText);
  const retestPoint = conditions(retestText);
  if (beforePoint && retestPoint) {
    const explicitAxes = new Set([...retestText.matchAll(referredAxes)].flatMap(match => match.slice(1).filter(Boolean))
      .map(axis => axis.toLowerCase()));
    for (const [axis, value] of Object.entries(beforePoint)) {
      if (!retestPoint[axis] && explicitAxes.has(axis)) retestPoint[axis] = value;
    }
  }
  const matchedAxes = Object.keys(beforePoint ?? {}).every(axis =>
    beforePoint?.[axis] === retestPoint?.[axis] ||
    new RegExp("\\b(?:same|identical|matched) " + axis + "\\b", "i").test(retestText));
  const namedAxesMatch = matchedAxes && hasMatchedNamedAxes(beforeText, retestText);
  const explicitlyRepeated = /\b(?:same|identical|matched|original) (?:operating |test )?(?:settings|setup|conditions|point)\b/i.test(retestText);
  const same = namedAxesMatch || explicitlyRepeated ||
    (matchedAxes || /\b(?:same|identical|matched|comparable) (?:operating )?(?:conditions|point)\b/i.test(retestText)) &&
    /\b(?:same|identical|matched|comparable) (?:operating )?(?:conditions|point|load|speed|temperature|setpoint|test|rpm|gear)\b/i.test(retestText);
  const different = new RegExp("\\b(?:different|changed|unmatched|unlike|higher|lower|heavier|lighter) (?:operating |commanded |fluid )?(?:conditions|operating point|" +
    conditionAxes + ")\\b|\\b(?:not (?:the )?(?:same|comparable|matched)|instead of)\\b", "i").test(retestText) ||
    [...retestText.matchAll(unrecordedAxes)].length > 0;
  const comparison = beforePoint && retestPoint
    ? compareInterventionConditions({ baseline: beforePoint, retest: retestPoint }) : "incomparable";
  const unresolved = Object.keys(beforePoint ?? {}).filter(axis => !retestPoint?.[axis]);
  const changedAxes = Object.keys(beforePoint ?? {}).filter(axis =>
    retestPoint?.[axis] && beforePoint?.[axis] !== retestPoint[axis]);
  const difference = changedAxes.length ? "Changed conditions: " + changedAxes.join(", ") + ". " :
    unresolved.length ? "Unconfirmed conditions: " + unresolved.join(", ") + ". " : "";
  const scoped = !same && comparison === "missing" && unresolved.length > 0 &&
    unresolved.every(axis => axis === "temperature" || axis === "operation") &&
    /\b(?:same|matched|identical) (?:[a-z-]+ ){0,2}(?:load|speed|rpm)\b/i.test(retest.join(" "));
  const qualifier = (comparison === "comparable" || namedAxesMatch) && !different ? "The reported operating conditions match. " : scoped ? "Only a partial operating match was reported. Confirm the original " +
    unresolved.join(" and ") + " before relying on this comparison. " : "";
  const incompatible = different || comparison === "incomparable" || (!same && !scoped && comparison === "missing");

  const article = change.clause.slice(change.match.index + change.match[0].length)
    .split(/\b(?:between|from|side[- ]to[- ]side)\b/i)[0].split(location)[0].trim()
    .replace(/^(?:the|an?)\s+/i, "").replace(/^(?:two|both)\s+/i, "");
  const articleName = article.replace(/s$/i, "").toLowerCase();
  const followsArticle = articleName && /^[a-z -]+$/.test(articleName) ?
    new RegExp("\\bfollowed (?:the )?" + articleName + "\\b", "i") : undefined;
  if (changes.length > 1 || /\b(?:and|both|as well as|together)\b/i.test(article) ||
      /\b(?:replaced|adjusted|cleaned|realigned|repaired|reprogrammed)\b/i.test(change.clause) ||
      reports.some((clause, index) => {
        if (index === change.index) return false;
        const match = intervention.exec(clause);
        return match && !describesSymptomMovement(clause, match);
      })) return {
    title: "The exchange does not isolate an individual component",
    detail: "More than one item changed. A symptom that moves after a combined change can implicate the combination or a disturbed connection.",
    nextChecks: ["Review available one-change-at-a-time observations from an approved comparable test."],
  };

  const outcomes = new Map<string, Set<boolean>>();
  let symptomAbsentOnRetest = false;
  let unresolvedPolarity = false;
  const conflictingPhenomenon = retest.some(report => {
    const other = symptomKind(report);
    return other !== undefined && !repeatsObservation(report, named);
  });
  for (const clause of retest) {
    const namedOutcome = repeatsObservation(clause, named);
    const reportedPhenomenon = phenomenonIdentity(clause);
    if (reportedPhenomenon && originalPhenomenon && reportedPhenomenon !== originalPhenomenon) continue;
    const unambiguousPronoun = !conflictingPhenomenon && linkedOutcomePronoun(clause);
    const linkedNegative = !conflictingPhenomenon && !outcomeNotRecorded.test(clause) && absentAtSite(clause, named) && resolveRetest(clause).length === 1 &&
      retest.some(report => repeatsObservation(report, named));
    if (!namedOutcome && !unambiguousPronoun && !linkedNegative) continue;
    if (/\b(?:could|might|may|expected|assumed|guess)\b/i.test(clause)) continue;
    const sites = resolveRetest(clause);
    const negative = absentAtSite(clause, named);
    const stayed = /\b(?:stayed|remained|persisted)\b/i.test(clause);
    const moved = /\b(?:moved|shifted|followed)\b/i.test(clause);
    if (!sites.length && negative && !/\b(?:other|opposite|destination|new (?:site|side|location|position)|original|old (?:site|side|location|position)|same location|same side)\b/i.test(clause))
      symptomAbsentOnRetest = true;
    if (sites.length === 2 && sites.every(site => pair.includes(site)) &&
        (present.test(clause) || negative)) {
      // An elliptical negative inherits the predicate only from the same
      // coordinated clause. A shared predicate cannot distinguish the sites.
      const halves = coordinatedSites(clause, resolveRetest);
      if (halves) {
        const polarities = halves.map(half => {
          if (outcomeNotRecorded.test(half)) return;
          const identity = phenomenonIdentity(half);
          if (identity && originalPhenomenon && identity !== originalPhenomenon) return;
          if (absentAtSite(half, named) || routineNegative.test(half) ||
              /\b(?:does|did|has|is|was) (?:not|none)(?: (?:show|record|observe|report|have) it)?[.! ]*$/i.test(half)) return false;
          if (present.test(half) && repeatsObservation(half, named) && !/\b(?:not|no|never)\b/i.test(half)) return true;
        });
        if (polarities[0] === true && polarities[1] === undefined &&
            /^(?:at|in|on)\b/i.test(halves[1]) && !/\b(?:not|no|never|none)\b/i.test(halves[1]) &&
            !present.test(halves[1])) polarities[1] = true;
        if (polarities.every(polarity => polarity !== undefined)) {
          halves.forEach((half, i) => {
            const site = resolveRetest(half)[0];
            const values = outcomes.get(site) ?? new Set<boolean>();
            values.add(polarities[i]!);
            outcomes.set(site, values);
          });
          continue;
        }
      }
      // A shared, explicit positive applies to both stated locations. Unknown
      // polarity prevents exclusivity without inventing a contradiction.
      if (!halves && namedOutcome && !negative && !outcomeNotRecorded.test(clause)) {
        for (const site of sites) {
          const values = outcomes.get(site) ?? new Set<boolean>();
          values.add(true);
          outcomes.set(site, values);
        }
      } else unresolvedPolarity = true;
      continue;
    }
    const namesDestination = /\b(?:other|opposite|destination|new (?:site|side|location|position))\b|\bfollowed (?:it|the (?:exchanged|moved|swapped) [a-z-]+)\b/i.test(clause) ||
      followsArticle?.test(clause);
    const namesOriginal = /\b(?:original|old (?:site|side|location|position)|same location|same side)\b/i.test(clause);
    const site = sites.length === 1 ? sites[0] :
      sites.length > 1 || namesDestination && namesOriginal ? undefined :
        namesDestination ? destination : namesOriginal ? original : undefined;
    if (!site || !pair.includes(site) || outcomeNotRecorded.test(clause) || (!negative && !present.test(clause))) continue;
    const values = outcomes.get(site) ?? new Set();
    values.add(!negative);
    outcomes.set(site, values);
    const siteExclusive = !negative &&
      exclusiveLocation.test(clause) &&
      !/\b(?:only (?:tested|checked|watched|observed|inspected|measured)|no (?:reading|record|test|observation))\b/i.test(clause);
    const other = siteExclusive ? (site === original ? destination : original) :
      moved && !negative && site === destination ? original :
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
  if (a?.has(true) && b?.has(true) || (a?.size ?? 0) > 1 || (b?.size ?? 0) > 1) return {
    title: "The substitution outcome is inconclusive",
    detail: "The reported outcomes place the symptom at both locations or conflict about one location. They cannot show that the symptom moved exclusively or stayed exclusively.",
    nextChecks: [comparableCheck],
  };
  if (incompatible) return {
    title: "The retest conditions do not establish a comparable substitution",
    detail: difference + "Keep the original and retest conditions separate. Until the same operating point is established, the location of the symptom cannot isolate the moved component or the original location.",
    nextChecks: [comparableCheck],
  };
  if ((symptomAbsentOnRetest && !a?.has(true) && !b?.has(true)) ||
      (a?.size === 1 && a.has(false) && b?.size === 1 && b.has(false))) return {
    title: "The symptom was not reproduced in the comparable retest",
    detail: "The absence is an observed retest outcome. It cannot distinguish whether the exchange affected the symptom or whether the symptom failed to recur for another reason.",
    nextChecks: ["Review additional comparable observations before attributing the change to either position or the moved component."],
  };
  if (!unresolvedPolarity && !symptomAbsentOnRetest && atDestination && a?.size === 1 && a.has(false)) return {
    title: "The symptom followed the moved component",
    detail: qualifier + "The symptom shifted to the recipient location. This " + (scoped ? "would narrow" : "narrows") +
      " the investigation to the moved component or something disturbed with it. It does not establish a specific defect.",
    nextChecks: ["Have the shop independently test the moved component and check its connections using the applicable service procedure."],
  };
  if (!unresolvedPolarity && !symptomAbsentOnRetest && atOriginal && b?.size === 1 && b.has(false)) return {
    title: "The symptom stayed at the original location",
    detail: qualifier + "The symptom did not follow the moved component, weakening the case against it. The retest " +
      (scoped ? "would favor" : "favors") +
      " a location-specific cause, such as the local connection, supply, mounting, or underlying mechanism. The result does not certify the moved component.",
    nextChecks: ["Have the shop compare location-specific inputs and connections at the affected and unaffected positions under the original test conditions."],
  };
  return {
    title: "The substitution outcome is inconclusive",
    detail: "The report does not establish that the same symptom was exclusive to either of the two locations after the change.",
    nextChecks: [a?.size === 1 && !b
      ? "Have the shop check for that same symptom at the destination, under the original operating conditions."
      : b?.size === 1 && !a
        ? "Have the shop check whether that same symptom remains at the original site, under the original operating conditions."
        : comparableCheck],
  };
}
