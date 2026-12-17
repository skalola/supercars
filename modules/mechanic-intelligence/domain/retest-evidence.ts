import { operatingConditions, repairVerification } from "./physics/operating-conditions";

const servicePhase = /\b(before|after|prior to|following) (?:the )?(?:[a-z-]+ ){0,3}(?:service|servicing|repair|replacement|adjustment|lubrication|maintenance)\b/i;
const unsupported = /\b(?:might|may have|if|would have|probably|predicted|expected|simulated|possibly|assum\w*|hypothetical|unrelated|different vehicle|another vehicle)\b/i;

// Match observed events to their negated noun forms across phases. Do not
// infer a negative outcome merely because the second note omits the symptom.
const observables = [
  "chatter", "rattle", "buzz", "hum", "vibrat", "flicker", "blink", "click", "hesitat",
  "squeak", "squeal", "stall", "shudder", "whin", "shake", "oscillat", "flutter", "stick",
];
function symptoms(text: string) {
  return observables.filter(root => new RegExp("\\b" + root.replace(/e$/, "e?") +
    "(?:e|es|s|d|ed|med|ing|ion|ions|ming)?\\b", "i").test(text));
}

function qualifiers(text: string) {
  const fields = new Map<string, string>();
  for (const [axis, expression] of [
    ["surface", /\b(wet|dry|damp|icy)\b/gi],
    ["setting", /\b(intermittent|automatic|manual|continuous|low|high)[ -](?:mode|setting|speed)\b/gi],
    ["motion", /\b(stationary|parked|moving|driving)\b/gi],
    ["duration", /\b(\d+|one|two|three|four|five|ten)[ -](seconds?|minutes?|hours?)\b/gi],
    ["travel", /\b(?:full[- ](?:forward|rearward|extension|retraction|travel)|mid[- ]?(?:point|stroke|travel)|end of (?:stroke|travel)|center position)\b/gi],
    ["grade", /\b(incline|slope|level ground|flat ground|downhill|uphill)\b/gi],
  ] as const) {
    const matches = [...new Set([...text.matchAll(expression)].map(m => m[0].toLowerCase().replace(/-/g, " ")))];
    if (matches.length > 1) return;
    if (matches.length) fields.set(axis, matches[0]);
  }
  for (const [key, value] of Object.entries(operatingConditions(text.replace(/\bwithout\b/gi, "")) ?? {}))
    if (key !== "repairState") fields.set(key, value);
  return fields;
}

export function retestEvidence(turns: readonly string[]) {
  const text = turns.join(" ").trim();
  if (!text || text.length > 1800 || turns.length > 8) return;
  const clauses = text.split(/(?<=[.!?;])\s+/);
  let questionIndex = clauses.length;
  if (questionIndex > 1 && clauses[questionIndex-2].endsWith("?") &&
      /^(?:name|identify|state|list|describe|explain)\b[^.?!]*\b(?:conditions?|controls?|comparison|observations?|evidence|measurements?)\b/i.test(clauses[questionIndex-1])) questionIndex--;
  while (questionIndex && clauses[questionIndex - 1].endsWith("?")) questionIndex--;
  const ask = clauses.slice(questionIndex).join(" ");
  clauses.splice(questionIndex, clauses.length - questionIndex, ask);
  if (!ask.includes("?") || !/\b(?:what|which|why|can|does|prove|establish|compar\w*|support|verify|locate|explain|attribut\w*)\b/i.test(ask)) return;
  const facts = clauses.slice(0,-1).join(" ");
  if (facts.includes("?")) return;
  if (unsupported.test(facts) || /\b(?:install|replace|buy|safe|drive|procedure|torque|calculate)\b/i.test(ask)) return;

  // Subtraction across a switch transition mixes two operating points.
  if (/\b(?:voltage drop|voltage loss|drop across|subtract)\b/i.test(ask) &&
      /\b(?:voltage|volts?)\b/i.test(facts) && /\b(?:measured|recorded|readings?)\b/i.test(facts) &&
      /\b(?:later|afterward|earlier|different times|separate runs)\b/i.test(facts) &&
      /\b(?:off|open circuit|unloaded|no load)\b/i.test(facts) &&
      /\b(?:current draw|on load|switched on|under load|energized|inrush|loaded)\b/i.test(facts) &&
      !/\b(?:never|not|simultaneous\w*)\b/i.test(facts)) return {
    title: "The terminal readings describe different load states",
    detail: "An unloaded reading and a reading under load are not a simultaneous endpoint pair. Subtracting them mixes supply or switching changes with path loss and cannot localize a voltage drop to the intervening conductor.",
    nextChecks: ["Obtain both endpoint voltages against the same reference at the same time under the same operating load, or a direct differential reading across that span during the loaded event."],
  };

  const controlled = controlledComparison(facts, ask);
  if (controlled) return controlled;

  // Retain the established verifier for explicit before/after repair records.
  if (repairVerification(turns)) return;
  const phases = clauses.slice(0,-1).map(c => servicePhase.exec(c)?.[1].toLowerCase());
  const explicitBefore = phases.findIndex(p => p === "before" || p === "prior to");
  const firstAfter = phases.findIndex(p => p === "after" || p === "following");
  // A reported complaint followed by an explicit post-service observation
  // can establish the earlier phase without a literal "before" label.
  const beforeIndex = explicitBefore >= 0 ? explicitBefore : firstAfter - 1;
  if (beforeIndex < 0) return;
  const before = clauses.slice(0,beforeIndex + 1).join(" ");
  const after = clauses.slice(beforeIndex + 1,-1).join(" ");
  if (!after || /\b(?:never|not performed|not done|another test article|not (?:absent|gone|quiet)|wasn't (?:absent|gone|quiet)|would|should|anticipated|expected|instead of)\b/i.test(after)) return;
  const missing = /\b(?:neither|unknown|unrecorded|did not record|no record|not recorded|missing)\b/i.test(before);
  if (missing && !/\b(?:log|record|reading|measurement|observation|result|report) (?:was |is )?(?:absent|gone|missing)\b/i.test(after) && /\b(?:after\w*|following|retest)\b/i.test(after) && /\b(?:absent|gone|disappeared|did not recur)\b/i.test(after)) {
    const axes = [
      [/\btemperature\b/i, "temperature"],
      [/\bcommand\w*|requested (?:position|state)\b/i, "commanded state or position"],
      [/\bload\b/i, "operating load"],
      [/\bspeed|rpm\b/i, "speed"],
    ] as const;
    const unknown = before.split(/\b(?:neither|unknown|unrecorded|did not record|no record|not recorded|missing)\b/i).at(-1)!;
    const names = axes.filter(([pattern]) => pattern.test(unknown)).map(([, name]) => name);
    if (names.length) return {
      title: "The original operating state is incomplete",
      detail: "The symptom was absent in the later check only. The original " + names.join(" and ") +
        " must be established before claiming a comparable retest. The later state cannot fill those gaps or prove a successful repair.",
      nextChecks: ["Recover the baseline " + names.join(" and ") + " from the original record and compare the same symptom under those conditions."],
    };
  }
  const i = phases.findIndex((p,n) => n > beforeIndex && (p === "after" || p === "following"));
  if (i < 0 || /\b(?:not|never|without|no)\b/i.test(before)) return;
  const original = qualifiers(before);
  const repeated = qualifiers(clauses[i]);
  const events = symptoms(before);
  if (!original || !repeated || events.length !== 1 ||
      /\b(?:absent|gone|quiet|disappeared|resolved|ceased|fixed)\b/i.test(before.replace(/\bfixed (?:load|speed|temperature|position|setting)\b/gi,""))) return;
  const event = events[0];
  const last = clauses.at(-2)!;
  const varied = [...original.entries()].filter(([axis,value]) =>
    axis !== "repairState" && repeated.has(axis) && value !== repeated.get(axis));
  const restored = varied.filter(([,value]) => {
    const escaped = value.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    return new RegExp("\\b(?:original|back (?:at|on|to)(?: the)?|returned to(?: the)?) " + escaped + "\\b", "i").test(last);
  });
  if (restored.length === 1 &&
      /\b(?:off|absent|gone|quiet|did not recur)\b/i.test(clauses[i]) &&
      /\b(?:again|returned|recurred)\b/i.test(last) && symptoms(last).includes(event) &&
      !/\b(?:not|never|no|without|other)\b/i.test(last)) return {
    title: "The symptom recurred at the original operating point",
    detail: "The absence on " + repeated.get(restored[0][0]) + " did not verify resolution at the original " + restored[0][1] +
      ". The symptom returned there after service. This establishes recurrence under that condition, without identifying the cause or proving that the operating condition alone controls it.",
    nextChecks: ["Have the shop document the recurring indication and independently verify the underlying system state under matched conditions before attributing it to a component."],
  };
  const noFurtherRun = clauses.slice(i+1,-1).every(c => /^(?:no one|nobody|never|no further|without)\b/i.test(c.trim()));
  const untested = /\b(?:nothing (?:is |was )?recorded|no (?:repeat|retest|record)|(?:not|never) repeated)\b/i.test(after);
  const sameEvent = symptoms(clauses[i]).includes(event) ||
    (untested && !symptoms(clauses[i]).length && symptoms(ask).includes(event));
  if (varied.length && (noFurtherRun || untested) && sameEvent &&
      /\b(?:without|no|absent|gone|quiet|did not recur)\b/i.test(clauses[i]) &&
      !/\b(?:other|another|returned|recurred|again)\b/i.test(clauses[i])) {
    const initial = [...original.values()].join(", ");
    const later = [...repeated.values()].join(", ");
    return {
      title: "The later check did not reproduce the original operating point",
      detail: "The reported absence at " + later + " cannot establish resolution at " + initial +
        ". The changed test state leaves the original complaint unresolved.",
      nextChecks: ["Obtain a same-component retest at " + initial +
        " with the original load, motion and operating conditions. Record whether the same symptom recurs."],
    };
  }
  if (!/\b(?:same|matched|comparable|identical)\b/i.test(clauses[i]) ||
      !/\b(?:without|no|absent|gone|did not recur)\b/i.test(clauses[i]) ||
      !symptoms(clauses[i]).includes(event) || symptoms(clauses[i]).length !== 1 ||
      /\b(?:different|other|instead|returned|recurred|again|not the same)\b/i.test(after) || i !== clauses.length-2) return;
  const common = before.toLowerCase().match(/\b[a-z-]{4,}\b/g) ?? [];
  if (!common.some(word => new RegExp("\\bsame (?:[a-z-]+ ){0,2}" + word + "\\b","i").test(clauses[i]) &&
      !/^(?:mode|test|speed|duration|conditions|time|load|setting|surface|glass)$/.test(word))) return;
  const held: string[] = [];
  const unbound: string[] = [];
  for (const [axis,value] of original) {
    if (repeated.has(axis) && value !== repeated.get(axis)) return;
    if (value === repeated.get(axis) || new RegExp("\\bsame " + axis + "\\b","i").test(clauses[i])) held.push(value);
    else unbound.push(axis);
  }
  if (held.length < 2) return;
  return {
    title: "The reported symptom was absent in the repeated check",
    detail: "The symptom was present before service and was not reproduced afterward with the reported controls (" +
      held.join(", ") + "). This supports an observed improvement for that run only. It does not prove which change caused it or establish a permanent fix.",
    nextChecks: [unbound.length ? "Confirm the original " + unbound.join(" and ") + " before extending that comparison to the complete operating state." :
      "Preserve the matched records and check for recurrence before attributing a cause."],
  };
}

// Qualitative A–B–A comparisons need the same observable at all three
// times, explicit restoration of the changed factor, and held controls.
function controlledComparison(facts: string, ask: string) {
  if (!/\b(?:evidence|infer|effect|separate|isolat\w*|factor|contribut\w*|support|establish|distinguish|cause|prove)\b/i.test(ask)) return;
  const joint = /\b(?:removed|added|changed|varied|adjusted|increased|reduced) (?:the )?([a-z-]+(?: [a-z-]+){0,3}) and (?:removed|added|changed|varied|adjusted|increased|reduced) (?:the )?([a-z-]+(?: [a-z-]+){0,3})[.;,]/i.exec(facts);
  const paired = joint ?? /\b(?:changed|varied|altered|adjusted) both ([a-z-]+(?: [a-z-]+){0,3}) and ([a-z-]+(?: [a-z-]+){0,3})[.;,]/i.exec(facts);
  if (paired && paired[1].toLowerCase() !== paired[2].toLowerCase() &&
      /\b(?:no (?:independent|separate|intermediate)|no (?:runs?|tests?|records?) [^.;]{0,35}only one|without (?:a |an )?(?:separate|intermediate)|together|simultaneously)\b/i.test(facts) &&
      !/\b(?:did not|never|not both|planned)\b/i.test(facts)) {
    return {
      title: "The comparison confounds two variables",
      detail: "Both " + paired[1] + " and " + paired[2] + " changed. The retest describes the combined state. It cannot determine either contribution separately, identify a failed part or exclude an interaction.",
      nextChecks: ["Compare records where only " + paired[1] + " changed with " + paired[2] + " fixed, and conversely, keeping the other test conditions matched."],
    };
  }
  const action = /\b(?:changed|varied|adjusted|altered) only (?:the |that )?([a-z-]+(?: [a-z-]+){0,3}?)(?= and |[,;.])/i.exec(facts);
  if (!action || /\b(?:not|never|also|instead|different|another|unconfirmed|unrecorded|perhaps|may)\b/i.test(facts)) return;
  const original = facts.slice(0, action.index);
  const changed = facts.slice(action.index + action[0].length);
  const factor = action[1].toLowerCase();
  const words = factor.split(" ");
  const target = words.slice(0,-1);
  const property = words.at(-1)!;
  // A restoration may name the complete control or just its head noun.
  // The latter is safe only when it denotes a unique factor in the report.
  const head = target.at(-1);
  const referent = head && target.length > 1 &&
    !new RegExp("\\b(?:other|another|second|different) (?:[a-z-]+ )?" + head + "\\b","i").test(facts)
    ? "(?:" + target.join(" ") + "|" + head + ")" : target.join(" ");
  const activeRestoration = referent && new RegExp("\\b(?:returning|returned|restoring|restored) (?:the )?" +
    referent + " to (?:its |the )?original " + property + "\\b", "i").exec(changed);
  const reversal = activeRestoration || new RegExp("\\b(?:original " + factor + " (?:was )?restored|restored (?:the )?(?:original )?" + factor + ")\\b","i").exec(changed);
  if (!reversal || !/\b(?:(?:held|stayed|kept) (?:fixed|constant)|other (?:settings|conditions) unchanged|all else (?:constant|unchanged))\b/i.test(facts)) return;
  const symptom = /\b([a-z-]+)(?: (?:noise|sound|symptom|signal))? was (?:present|audible|visible)\b/i.exec(original)?.[1] ??
    /\b(?:gave|produced|made|reported|heard) (?:a |an |the )?([a-z-]+) (?:sound|noise|symptom|signal)\b/i.exec(original)?.[1];
  if (!symptom || /^(?:it|that|this|there)$/i.test(symptom)) return;
  const absent = new RegExp("\\b" + symptom + "(?: (?:noise|sound|symptom|signal))? (?:disappeared|stopped|was absent|ceased)\\b","i");
  const returned = new RegExp("\\b" + symptom + "(?: (?:noise|sound|symptom|signal))? (?:returned|recurred|reappeared|was present)\\b","i");
  const resumed = changed.slice(reversal.index);
  const broughtBack = new RegExp("\\bbrought (?:the )?" + symptom + " back\\b", "i");
  if (!absent.test(changed.slice(0,reversal.index)) || !(returned.test(resumed) || broughtBack.test(resumed))) return;
  return {
    title: "The symptom tracked a controlled reversal",
    detail: "The " + symptom + " was present initially, disappeared when only " + factor +
      " changed, and returned when the original state was restored. With other settings held fixed, this supports an effect of that variable in the test. It does not identify a defective part or establish the mechanism.",
    nextChecks: ["Review an independent repeat under the same conditions before attributing a specific physical failure."],
  };
}
