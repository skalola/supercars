import { unobservedWindow } from "./trace-window";
import { ceasedEvent, orderedLog, repeatedOutcome } from "./comparison-record";
import { operatingConditions } from "./physics/operating-conditions";

const uncertain = /\b(?:suppose|possibly|perhaps|hypothetical|might|could|never|if|planned|proposed|suspect|probably|uncertain|unsure)\b/i;
const attribution = /\b(?:what|why|can|does|evidence|support|implicate|explain|mean|suggest|justify|cause|caused|causal|attribute|prove|establish|conclude|responsible|isolate|fix(?:es|ed|ing)?|solv(?:e|es|ed|ing)|faulty|confirm|credit|distinguish|inference|infer|implicate|responsibility|explain|identify|which|separate)\b/i;
const change = /\b(?:chang(?:ed|ing)|replac(?:ed|ing)|adjust(?:ed|ing)|clean(?:ed|ing)|renew(?:ed|ing)|install(?:ed|ing)|tighten(?:ed|ing)|reconnect(?:ed|ing)|reseat(?:ed|ing)|swapp(?:ed|ing)|repair(?:ed|ing)|(?:second|next|additional) (?:change|adjustment) was made|flushed|secured|removed|chilled|heated|dried|centered|centred|reset|serviced|renewed|recalibrated|(?:ran|performed|completed|carried out) (?:a |an |the )?(?:[a-z-]+ ){0,3}(?:calibration|adjustment|alignment|reset|relearn)|relearned|bled|(?:re)?aligned|rotated|serviced|exchanged|interchanged|moved|switched|transferred|relocated|rotated|corrected|repositioned|lubricated|refitted|repaired)\b/gi;
const improved = /\b(?:disappeared|cleared|stopped|resolved|ceased|vanished|gone|improved|eliminated|went away|no longer|did not (?:return|recur)|no (?:longer|recurrence|symptom)|back to normal|returned to normal|now normal|absent|quiet|silent|smooth(?:ly)?|fixed)\b/i;

const missingObservation = /\b(?:no (?:symptom )?(?:results?|outcomes?|observations?|readings?) (?:were |was )?(?:taken|recorded|captured|available)|(?:results?|outcomes?|observations?|readings?) (?:is|was|were|are) (?:missing|unrecorded|not recorded|unknown)|(?:did not|didn't|never) (?:log|record|document|capture|observe) (?:a |the |any )?(?:post[- ](?:change|repair|service) )?(?:retests?|repeats?|results?|outcomes?|observations?|readings?))\b/i;
const explicitAbsence = /\b(?:no longer (?:present|audible|visible|detectable|there|apparent|evident)|(?:could|can) no longer (?:be )?(?:hear|heard|see|seen|detect|detected)|absent|gone|disappeared|vanished|did not (?:return|recur)|no (?:further |repeat )?(?:symptom|noise|sound|vibration|recurrence)|no longer (?:produced?|reproduced?|showed?|observed|heard)|(?:stayed|was|remained|ran) (?:quiet|silent)|(?:repeat|retest|check|run|operation|response|travel|motion) (?:was|remained|returned to) normal)\b/i;
const missingIntermediate = /\b(?:without (?:running|testing|repeating|measuring|recording|checking)[^.;]{0,35}\bbetween|no (?:run|test|repeat|reading|measurement|observation)s? (?:was |were )?(?:(?:taken|recorded|performed|made) )?between)\b/i;
const mixedRuns = /\b(?:some|several|certain) (?:repetitions|repeats|runs|checks|trials|cycles)\b[^.;]*\b(?:others|other (?:repetitions|repeats|runs|checks|trials|cycles))\b/i;
const explicitPresence = /\b(?:persisted|remained (?:present|audible)|still (?:present|audible|occurring|bound|binds?|stuck|sticks?|jammed|jams?|rattled|rattles?|vibrated|vibrates?|hesitated|hesitates?)|continued|(?:symptom|sound|noise|vibration|fault|hesitation|shudder) (?:was |remained |stayed )?unchanged|recurred|returned|(?:was|is) (?:present|audible))\b/i;

function interventionOutcome(segment: string) {
  const records = segment.split(/[.;]|\b(?:but|whereas|while another)\b/i).filter(record =>
    !missingObservation.test(record) && !/\b(?:should|would|could|expected|predicted|targeted|asks? whether)\b/i.test(record),
  );
  if (records.some(record => {
    const repetitions = record.search(mixedRuns);
    if (repetitions < 0) return false;
    const firstOutcome = record.slice(0, repetitions);
    const otherOutcome = record.slice(repetitions);
    const firstHasSymptom = explicitPresence.test(firstOutcome) ||
      /\b(?:flicker\w*|drop(?:s|ped|ping)? out|cut(?:s|ting)? out|hesitat\w*|rattl\w*|stalls?|stalled|jam\w*|bind\w*)\b/i.test(firstOutcome);
    return firstHasSymptom &&
      (explicitAbsence.test(otherOutcome) || /\b(?:clean|normal|clear|steady|smooth|silent) on (?:the )?others\b/i.test(otherOutcome));
  })) return "MIXED";
  if (countedMixedRuns(segment)) return "MIXED";
  const present = records.some(record => explicitPresence.test(record) && !/\b(?:not|never)\b/i.test(record));
  const absent = records.some(record => explicitAbsence.test(record) &&
    !/\b(?:less|partly|partially|intermittent|sometimes|not|never)\b/i.test(record.replace(/did not (?:return|recur)/ig, "")));
  if (present && absent) {
    return /\b(?:same (?:repeat|retest|check|run|trial|event)|conflicting (?:records|reports|observations))\b/i.test(segment)
      ? "CONFLICT" : "UNRESOLVED";
  }
  if (present) return "PRESENT";
  if (absent) return "ABSENT";
  return records.some(record => improved.test(record)) ? "IMPROVED" : "MISSING";
}

function countedMixedRuns(segment: string) {
  const count = String.raw`[1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten`;
  const clean = new RegExp(String.raw`\b(${count}) (?:repeats?|runs?|checks?|trials?|cycles?|repetitions?) (?:were|was) (?:clear|clean|normal|quiet|silent|smooth|free of (?:the )?symptom)\b`, "i").exec(segment);
  if (!clean) return;
  const contrast = segment.slice(clean.index + clean[0].length);
  const resumed = /^\s*,?\s*(?:but|whereas|however)\s+(?:(?:in|on|during)\s+)?(?:the\s+)?(?:next|following|remaining|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(?:st|nd|rd|th))(?:\s+(?:repeats?|runs?|checks?|trials?|cycles?|repetitions?))?\s+([^.;]+)/i.exec(contrast);
  if (!resumed || /\b(?:might|could|should|would|expected|not|never)\b/i.test(resumed[1]) ||
      !/\b(?:recurred|returned|persisted|(?:revers\w*|hesitat\w*|rattl\w*|flicker\w*|jam\w*|bind\w*|stall\w*)\s+again|(?:showed|had|reproduced) (?:the |a )?(?:symptom|fault|problem|noise))\b/i.test(resumed[1])) return;
  return clean[1].toLowerCase();
}

function splitEvidence(turns: readonly string[], allowMissingObservation = false) {
  // A report can occupy a separate chat message without a final period.
  const text = turns.map(turn => turn.trim()).filter(Boolean)
    .map((turn, i, list) => i < list.length - 1 && !/[.!?;]$/.test(turn) ? turn + "." : turn).join(" ");
  if (text.length > 1600 || !text.endsWith("?")) return;
  const sentences = text.split(/(?<=[.!?;])\s+/);
  const firstQuestion = sentences.findIndex(sentence => sentence.endsWith("?"));
  if (firstQuestion < 1 || sentences.slice(firstQuestion).some(sentence => !sentence.endsWith("?"))) return;
  const facts = sentences.slice(0, firstQuestion).join(" ").replace(/[.;!]$/, "");
  if (uncertain.test(allowMissingObservation
    ? facts.replace(/\bnever (?:watched|viewed|covered|monitored|saw|observed|recorded|filmed)\b/gi, "unobserved")
    : facts)) return;
  return { facts, objective: sentences.slice(firstQuestion).join(" ") };
}

export function coupledChangeComparison(turns: readonly string[]) {
  // A proposal can justify only an evidence limitation, even if the note forecasts an outcome.
  const proposalPacket = splitEvidence(turns.map(turn => turn.replace(/\b(?:proposed|planned)\b/gi, "discussed").replace(/\bnever performed\b/gi, "not carried out")));
  if (proposalPacket && attribution.test(proposalPacket.objective) &&
      /\b(?:discussed|considered|recommended)\b[^.;]+\b(?:and|alongside|along with|together with|plus)\b/i.test(proposalPacket.facts)) {
    const knownUnperformed = /\b(?:completed neither|neither was (?:done|performed)|not carried out)\b/i.test(proposalPacket.facts);
    const unknownCompletion = /\b(?:neither (?:[a-z-]+ ){0,3}(?:recorded|confirmed|documented) as (?:completed|done|performed)|(?:no|without) (?:record|confirmation|documentation) of (?:completion|work performed)|completion (?:is |was )?(?:unconfirmed|unknown|not recorded))\b/i.test(proposalPacket.facts);
    if (knownUnperformed || unknownCompletion) return {
      title: "Separate proposed work from completed changes",
      detail: knownUnperformed
        ? "The unperformed interventions cannot explain the observed outcome. A later improvement after other work does not establish its cause. Compare documented changes and retest conditions before assigning credit."
        : "The record does not establish that either intervention was performed. A prediction of how the system should behave afterward is not an observed retest. The proposals cannot be credited from this record.",
      nextChecks: ["Confirm what work was actually completed and obtain a before-and-after symptom observation under matching conditions."],
    };
  }
  const packet = splitEvidence(turns);
  if (!packet || !attribution.test(packet.objective)) return;
  const timeline = orderedLog(packet.facts);
  if (!timeline) return;
  const {facts} = timeline;
  // Intransitive motion describes a response. It does not constitute
  // a person relocating a component between observations.
  const reportedActions = [...facts.matchAll(change)].filter(action =>
    !/^moved$/i.test(action[0]) ||
    !/^\s+(?:slowly|quickly|freely|smoothly|erratically|normally|intermittently|sluggishly|unevenly|only (?:when|under)|at \d|through\b|\d)/i.test(facts.slice(action.index + action[0].length)));
  const actions = reportedActions.filter(action => {
    const prefix = facts.slice(0, action.index).split(/[.;,]|\b(?:and|but|then)\b/i).at(-1) ?? "";
    const suffix = facts.slice(action.index! + action[0].length).split(/[.;,]|\b(?:and|but|then)\b/i)[0];
    // "with a cover installed" is a baseline configuration, not a new intervention.
    if (/^(?:installed|removed|connected|disconnected)$/i.test(action[0]) &&
        /\bwith (?:the |a |an )?(?:[a-z-]+ ){1,5}$/i.test(prefix) && !suffix.trim()) return false;
    return !/\b(?:not|never|without|declined to|decided against|only considered)\b/i.test(prefix) &&
      !/\b(?:was|were) not (?:performed|done|completed)\b/i.test(suffix);
  });
  if (/\b(?:only change|only variable|all else (?:held )?constant)\b/i.test(facts) &&
      /\bfrom (?:open to (?:closed|shut)|(?:closed|shut) to open|on to off|off to on)\b/i.test(facts) &&
      /\b(?:quiet|absent|gone|disappeared)\b.+\b(?:returned|recurred|resumed)\b.+\b(?:again|restored|reversed)\b/i.test(facts) &&
      !/\b(?:not|never|also changed)\b/i.test(facts)) return {
    title: "The symptom tracks the reversible state change",
    detail: "The symptom disappeared in the alternate state and returned on reversal. At the reported fixed conditions that supports a state-dependent effect. It does not identify a failed component or prove the mechanism.",
    nextChecks: ["Compare the measured response in each state against the applicable design criteria before recommending work."],
  };
  const assertedActions = facts.split(/(?<=[.;])\s+/).filter(clause => !missingObservation.test(clause));
  if (!actions.length || /\b(?:not performed|was not|were not|has not|have not)\b/i.test(assertedActions.join(" "))) return;
  const windows = actions.map((action,index) => facts.slice(action.index! + action[0].length, actions[index+1]?.index ?? facts.length));
  const baseline = facts.slice(0, actions[0].index);
  const afterAction = windows.map(window => {
    const state = interventionOutcome(window);
    return state === "IMPROVED" && ceasedEvent(baseline, window) ? "ABSENT" : state;
  });
  if (actions.length > 1 && afterAction.includes("CONFLICT")) {
    return {
      title: "Resolve the conflicting retest records",
      detail: "The records for one repeat disagree about whether the symptom persisted. That repeat cannot isolate either intervention." +
        (afterAction.at(-1) === "MISSING" ? " No symptom outcome was recorded after the last change." : ""),
      nextChecks: ["Reconcile the reports against the original observation and test conditions. Obtain a documented matched retest after the last change before assigning individual effects."],
    };
  }
  if (afterAction.at(-1) === "MISSING" &&
      (missingObservation.test(facts.slice(actions.at(-1)!.index)) ||
       /\b(?:result|outcome|retest|observation)s? (?:is|was|were|are) absent\b/i.test(facts))) return {
    title: "The work log lacks a retest outcome",
    detail: "A completed intervention does not establish that the symptom changed or identify which item was responsible. Even an improvement after a combined change would not isolate either item without a separate comparison.",
    nextChecks: ["Obtain the original and post-change symptom observations at each affected location under matching operating conditions."],
  };
  const finalRetest = facts.slice(actions.at(-1)!.index);
  const beforeConditions = operatingConditions(baseline);
  const afterConditions = operatingConditions(finalRetest);
  // Repair phase is the intervention variable, not a control to hold constant.
  const hasBoundMismatch = beforeConditions && afterConditions &&
    Object.entries(beforeConditions).some(([dimension, value]) => dimension !== "repairState" && afterConditions[dimension] && afterConditions[dimension] !== value);
  const measuredTemperature = (phase: string) => new Set([...phase.matchAll(/(-?\d+(?:\.\d+)?)\s*°\s*C\b/gi)].map(m => Number(m[1])));
  const initialTemperatures = measuredTemperature(baseline);
  const finalTemperatures = measuredTemperature(finalRetest);
  const temperatureChanged = initialTemperatures.size === 1 && finalTemperatures.size === 1 &&
    !finalTemperatures.has([...initialTemperatures][0]);
  const unmatched = hasBoundMismatch || temperatureChanged ||
    /\b(?:different|changed|lighter|heavier|lower|higher|unmatched) (?:operating |test )?(?:conditions?|load|speed|temperature|rpm)|\b(?:instead of|not (?:the )?same)\b/i.test(finalRetest);
  const operatingStates = (text: string) => text.toLowerCase().match(/\b(?:cold|warm|hot)[ -](?:idle|cruise|(?:re)?start|acceleration)\b/g)?.map(value => value.replace("-", " ")) ?? [];
  const beforeStates = operatingStates(baseline);
  const afterStates = operatingStates(finalRetest);
  const repeatedState = beforeStates.length === 1 && afterStates.length === 1 && beforeStates[0] === afterStates[0];
  const equivalent = !unmatched && (repeatedState ||
    /\b(?:same|identical|matched|unchanged|constant|comparable) (?:[a-z]+(?:-[a-z]+)* ){0,3}(?:conditions?|load|speed|temperature|rpm|setting|command|test|checks?|runs?|trials?|setup|cycle|fluid level)\b/i.test(finalRetest) ||
    /\b(?:under|at|with) (?:the )?original (?:[a-z-]+ ){0,2}(?:conditions|settings|load|speed|temperature)\b|\b(?:conditions|load|speed) (?:were |was )?(?:held |kept )?(?:constant|fixed|unchanged)\b/i.test(finalRetest));
  if (actions.length === 2) {
    const between = facts.slice(actions[0].index! + actions[0][0].length, actions[1].index);
    const absentOnRetest = afterAction[1] === "ABSENT";
    const repeatedTrial = /\b(?:during|on|in) (?:the |a )?(?:retest|repeat (?:test|trial|run|check))\b|\b(?:ran|tried|checked|tested|operated|cycled|drove|exercised) (?:[\w-]+ ){0,5}again\b|\brepeated (?:the |that )?(?:test|trial|cycle|run|check)\b/i;
    const intermediate = repeatedOutcome(baseline, between);
    const earlierRetest = intermediate === "ABSENT" || repeatedTrial.test(between) || /\b(?:(?:test|check|trial|run|retest) (?:immediately )?(?:after|following)|before (?:any|the next|another|touching|the second)|(?:first|initial|earlier|next) (?:repeat|retest|check|run))\b/i.test(between);
    const laterAction = timeline.ordered || /\b(?:prior to|ahead of|before) (?:the )?(?:[\w-]+ ){0,4}(?:was |were )?$/i.test(between) || /\b(?:later|then|afterwards?|subsequently|next step|after (?:that|the (?:first|initial) (?:repeat|retest|check|run)))\b/i.test(
      between + " " + finalRetest.split(/[.;]/)[0],
    );
    if (afterAction[0] === "IMPROVED" && laterAction && intermediate !== "PRESENT" &&
        !/\b(?:not|never|other|another|different|partly expected|unrelated|ambient|temperature|voltage|power supply|normal load|normal speed)\b/i.test(between) &&
        /\b(?:improved|resolved|went away|quiet|silent|smooth(?:ly)?|eliminated|no longer|ceased|disappeared|cleared|back to normal)\b/i.test(between)) return {
      title:"The improvement was observed before the later work",
      detail:"The second intervention cannot explain an improvement already recorded. This timing does not establish that the first change was the sole cause, that the symptom was completely absent, or that the later work had no separate effect.",
      nextChecks:["Compare the original symptom under matching conditions immediately before and after each intervention. Keep improvement distinct from confirmed resolution."],
    };
    const verifiedOutcome = afterAction[0] === "ABSENT" && intermediate !== "PRESENT";
    if (verifiedOutcome && laterAction && !earlierRetest && !/\b(?:other|different|another|without|new symptom)\b/i.test(between)) {
      return {
        title: "The reported absence precedes the second change",
        detail: "The later work cannot account for an outcome already recorded before it. Timing alone does not prove the first change caused the result, that the symptom was tested under the original conditions, or that the improvement lasted.",
        nextChecks: ["Verify the original symptom and operating point for the intermediate observation. Compare separate matched outcomes for each change before assigning credit."],
      };
    }
    if (verifiedOutcome && earlierRetest && laterAction) {
      return {
        title: "The later intervention cannot explain the earlier absence",
        detail: "The symptom was already absent in the first retest, before the second intervention. That rules out the later intervention as the cause of the earlier disappearance. The record alone does not establish the first intervention as the sole cause or measure the later change's independent effect.",
        nextChecks: ["If needed, compare the logged retest conditions and independently recorded effects without undoing completed work."],
      };
    }
    const firstStillPresent = intermediate === "PRESENT" || afterAction[0] === "PRESENT" ||
      /\bstill (?:rattled|buzzed|clicked|shuddered|hesitated|leaked|vibrated|occurred|persisted|recurred|squeaked|whined|made [^.;]+?)\s+after\b[^.;]*$/i.test(facts.slice(0, actions[0].index));
    if (!afterAction.includes("UNRESOLVED") && firstStillPresent &&
        (absentOnRetest || afterAction[1] === "IMPROVED") && !/\b(?:reversed|undid|restored|reverted|unrelated|different symptom)\b/i.test(facts)) {
      return {
        title: equivalent ? "The first change alone did not resolve the reported symptom" : "Confirm that the staged tests were comparable",
        detail: "The symptom persisted after the first change and " +
          (absentOnRetest ? "was absent in the reported retest after the second. " : "improved after the second. ") +
          (equivalent ? "At the matched operating point, that supports the combined outcome." : "A different operating point could account for that difference.") +
          " If the first change remained in place, the second was never tested alone. Its independent effect and any interaction are unresolved.",
        nextChecks: ["Compare independent records for the second change alone under the original conditions. Do not undo a repair to recreate a fault."],
      };
    }
  }
  const attributionFacts = assertedActions.join(" ");
  if (/\b(?:separately|individually|only|one at a time|between (?:those )?changes|didn't|did not (?!return|recur)|not (?:changed|fixed|improved|resolved|replaced)|still (?:present|occurs|persists)|unrelated)\b/i.test(attributionFacts)) return;
  const first = actions[0];
  const sentenceStart = Math.max(facts.lastIndexOf(".", first.index), facts.lastIndexOf(";", first.index)) + 1;
  const following = facts.slice(first.index + first[0].length);
  const boundary = following.search(/[.;]|,\s+(?=(?:it|they|the \w+) (?:was|were|became|remained|ran|stayed)\b)|,?\s+(?:and )?(?:then|afterwards?|subsequently|now)\b/i);
  if (boundary < 0) return;
  const intervention = facts.slice(sentenceStart, first.index + first[0].length + boundary);
  const result = following.slice(boundary);
  const finalOutcome = afterAction.at(-1);
  const tracking = finalOutcome !== "ABSENT" && finalOutcome !== "IMPROVED" &&
    /\b(?:moved|transferred|relocated|swapped|exchanged|interchanged|switched)\b/i.test(intervention) &&
    /\b(?:track\w*|follow\w*|mov(?:es?|ed)|migrat\w*|shift\w*|switch\w*|transfer\w*|travel\w*|relocat\w*|changed (?:sides?|locations?)|now (?:at|on|in))\b/i.test(result) &&
    !/\b(?:did not|didn't|never|not|no longer|unconfirmed)\b/i.test(result);
  if (!tracking && finalOutcome !== "ABSENT" && finalOutcome !== "IMPROVED" && finalOutcome !== "MIXED") return;
  if (/\b(?:not|never|neither|no evidence)\s+(?:fully |actually )?(?:gone|quiet|smooth|fixed|resolved|cleared|absent|improved|eliminated)\b/i.test(result)) return;
  const simultaneous = /\b(?:together|simultaneously|both|same (?:visit|time|repair|session|service|operation|maintenance pass|maintenance stop)|at once|as (?:a|one) (?:unit|assembly|pair)|(?:in|during) (?:one|a single) (?:visit|operation|session|maintenance pass|service stop)|multiple changes)\b/i.test(intervention);
  const article = intervention.split(/\b(?:between|from|across)\b/i)[0];
  const coordinated = /\b(?:and|plus|along with|as well as)\b|\+/i.test(article);
  const interventionEnd = first.index! + first[0].length + boundary;
  const inIntervention = (action: RegExpMatchArray) => action.index! >= sentenceStart && action.index! < interventionEnd;
  const separateActions = actions.filter(inIntervention).length > 1;
  if (reportedActions.some(action => inIntervention(action) && !actions.includes(action))) return;
  // Separate sentences can document one intervention window. Do not merge
  // stages if an outcome was observed between them or the scope changed.
  // Absence of an intermediate record does not prove there was no
  // intermediate test. Hold individual attribution across a series.
  const endOnly = actions.length > 1 && actions.length <= 4 &&
    actions.every(a => !/^(?:moved|exchanged|transferred|swapped|interchanged|rotated|changed)$/i.test(a[0])) &&
    windows.slice(0,-1).every((w,i) => afterAction[i] === "MISSING" &&
      !repeatedOutcome(baseline,w) && !/\b(?:repeat\w*|between|test\w*|separate\w*|run|ran|still|check\w*|before|after|returned|again|unchanged|same symptom)\b/i.test(w)) &&
    !/\b(?:different|not|without|other|instead|reversed|undone|unrelated|separately|another|previous|reverted|declined|cancelled|individually)\b/i.test(facts) &&
    (finalOutcome === "ABSENT" || finalOutcome === "IMPROVED") &&
    /\b(?:retest|repeat|run|check|trial|cycle|again|afterward\w*)\b/i.test(finalRetest);
  if (endOnly && !coordinated && !unmatched && !missingIntermediate.test(facts)) return {
    title: "The final observation cannot separate the changes",
    detail: "The record describes " + actions.length + " interventions before the reported improvement. It does not establish the symptom state after each individual change. The final result alone cannot identify a sole cause or rule out an interaction.",
    nextChecks: ["Compare documented outcomes immediately before and after each change under the original operating conditions. Keep individual effects unresolved if those records are unavailable."],
  };
  const sameWindow = actions.length > 1 && afterAction.slice(0,-1).every((state,i) =>
    state === "MISSING" && !repeatedOutcome(baseline, windows[i])) &&
    (missingIntermediate.test(facts) || /\b(?:before (?:any|the next) (?:check|test|run|observation)|both (?:changes|operations|jobs|steps) (?:were )?(?:complete|done|made)|(?:all|both) (?:in|during) (?:one|the same) (?:visit|session|pass))\b/i.test(facts)) &&
    !/\b(?:different (?:vehicle|complaint|job)|reversed|reverted|undone|unrelated|cancelled)\b/i.test(facts);
  if (!sameWindow && (!coordinated || (!simultaneous && !separateActions && !missingIntermediate.test(facts)))) return;
  if (/\b(?:left and right|right and left|front and rear|rear and front)\b/i.test(article) &&
      !separateActions && !/\b(?:together|simultaneously)\b/i.test(article)) return;
  if (finalOutcome === "MIXED") return {
    title: "The symptom was not consistently absent after the changes",
    detail: (countedMixedRuns(finalRetest)
      ? "The post-change log reports " + countedMixedRuns(finalRetest) + " clean results before the symptom recurred on a separate run. "
      : "Different repetitions in the post-change log had different outcomes. ") +
      "The symptom still occurred on some runs, so the record does not establish resolution. The combined changes do not isolate a failed part or an individual intervention.",
    nextChecks: ["Compare the operating conditions and observations run by run. Preserve the recurring results and seek independently documented evidence that separates the changes."],
  };
  // For any pair of co-varying factors both single-factor explanations
  // predict the same observations. Neither is independently identified.
  const temperatureNote = temperatureChanged
    ? "Temperature changed from " + [...initialTemperatures][0] + " °C to " + [...finalTemperatures][0] + " °C. " : "";
  const changedExcitation = /\b(?:stationary|bench|static)\b/i.test(baseline) && /\b(?:road|moving|driving)\b/i.test(finalRetest);
  if (unmatched || changedExcitation) return {
    title: "The combined changes and the operating conditions are confounded",
    detail: temperatureNote + (changedExcitation ? "The stationary and moving tests also used different excitation. " : "") + "The retest cannot verify the outcome at the original operating point or identify which individual change affected the symptom.",
    nextChecks: ["Compare the same symptom at matched load, temperature and speed, then look for independent evidence that separates the changes."],
  };
  if (/\b(?:heated|chilled|cooled|warmed)\b/i.test(intervention) &&
      /\b(?:removed|installed|attached|detached|replaced)\b/i.test(intervention)) return {
    title: "Temperature and the physical configuration changed together",
    detail: "The reported improvement applies to the combined state. It cannot isolate temperature from the change in installed equipment, contact or load, or rule out an interaction.",
    nextChecks: ["Compare records at the two temperatures with the same equipment installed, then compare configurations at a fixed temperature."],
  };
  if (tracking) return {
    title: "The symptom followed a group of changes",
    detail: "The relocation implicates the moved group or a connection disturbed during the transfer. Both items changed together, so this test cannot identify which individual component caused the fault.",
    nextChecks: ["Look for an approved comparison in which only one item changed and the other stayed fixed. Compare both locations under the same load and operating conditions before attributing the fault."],
  };
  return {
    title: "The combined intervention cannot isolate a single cause",
    detail: (equivalent ? (afterAction.at(-1) === "ABSENT" ? "The symptom was absent in the comparable retest. " : "The symptom improved in the comparable retest. ") : "Confirm that the original conditions were reproduced. ") + "The improvement followed multiple changes. Either change or their interaction could explain it. The result alone cannot prove which component was faulty or which change fixed the symptom.",
    nextChecks: ["Look for independent before-and-after evidence isolating one change at a time under the same operating conditions. Without that comparison, leave individual attribution unresolved."],
    sources: [{ label: "NIST engineering statistics handbook · confounding", href: "https://www.itl.nist.gov/div898/handbook/toolaids/pff/E-Handbook.pdf#page=1339" }],
  };
}

const trace = /\b(?:traces?|marker|wet(?:ness)?|damp(?:ness)?|fluid|dye|tracer|seepage|leak(?:age)?|oil|coolant|drips?|drops?|droplets?|beads?|bubbles?|stain|smoke|mist|residue|moisture|humidity|condens\w*|fog(?:ged|ging)?|water|vapo[u]?r|fluorescen\w*)\b/i;
const emergence = /\b(?:first|earliest|showed up|showing up|initial(?:ly)?|surfaced|originat\w*|emerg\w*|appear\w*|form(?:s|ed)?|start(?:s|ed)?|coming from|escap\w*|bead\w*|seep\w*|became wet|turned wet)\b/i;
// Use the same vocabulary for a reported trace and its explicit absence.
const noTrace = new RegExp("\\b(?:no|without|free of|clear of|absence of|no sign of|no evidence of|no trace of) (?:any |fresh |visible |new )?(?:" + trace.source + ")\\b", "i");
function isClearSite(clause: string, traceUnderObservation: boolean) {
  if (/\b(?:not|wasn't|isn't|never|no longer|neither) (?:still )?(?:dry|clean|clear|free|without)\b/i.test(clause)) return false;
  // An elliptical negative inherits only the observation type. A camera
  // seeing nothing through an obstruction is not evidence of a clear site.
  if (traceUnderObservation &&
      /\b(?:nothing (?:appeared|formed|emerged|showed|escaped|surfaced)|(?:showed|detected|recorded|observed|saw) (?:nothing|none)|no sign of it)\b/i.test(clause) &&
      siteMarker.test(clause) && !/\b(?:else|except|until|later|at first|initially)\b/i.test(clause)) return true;
  return noTrace.test(clause) || /\b(?:dry|clean and clear|showed nothing|(?:remained|stayed|was) (?:clean|clear))\b/i.test(clause);
}
const observationGap = /\b(?:unobserved|unrecorded|obscured|hidden|blocked from view|(?:outside|out of) (?:the )?(?:camera |field of )?view|blind spot|off camera|not visible|not (?:filmed|observed|recorded|monitored)|(?:nobody|no one|never) (?:watched|viewed|covered|monitored|saw|recorded|observed|filmed)|no (?:direct )?(?:observation|record|footage|video|view)|(?:recording|video|observation) (?:began|started) after)\b/i;
const siteMarker = /\b(?:at|from|near|around|along|on|under|above|below|between|through|out of)\b/i;

export function traceOriginComparison(turns: readonly string[]) {
  const packet = splitEvidence(turns, true);
  if (!packet || !/\b(?:region|area|source|entry|origin|locali[sz]\w*|where|which|leak|infer|conclude|establish|implicate|point|prove|suspect|focus|support)\b/i.test(packet.objective)) return;
  // Distinguish first observation from the first place material was
  // found after the run. A final inspection cannot establish the onset.
  const retrospective = /\b(?:only (?:after|once)|after (?:the )?(?:run|test|cycle) (?:ended|finished|was over)|by the time|already (?:wet|present)|found afterward|after the fact|no (?:earlier|prior) (?:image|frame|view|record)|missed the (?:start|onset))\b/i.test(packet.facts);
  // Preserve fronted location phrases with their predicate. A comma
  // between two independent reports remains a hard channel boundary.
  const scoped = packet.facts.replace(/(^|[.;]\s*)((?:at|near|above|below|around|along|under|from|on) (?:the |a |an )?[\w-]+(?: [\w-]+){0,4}),\s+(?!(?:at|near|from|on)\b)/gi,"$1$2 ");
  const clauses = scoped.split(/[.;,]|\b(?:but|while|whereas|and|then)\b/i).map(value => value.trim()).filter(Boolean);
  // Missing visibility is a property of the observation, never a dry control.
  const visible = clauses.filter(c => !observationGap.test(c));
  // Bind onset and control as separate channel observations. Allow the
  // description of the trace to occur once for both clauses.
  const onset = (c:string) => emergence.test(c) ||
    /\b(?:initial|new|fresh|earliest)\b.+\b(?:showed|visible|noticed|seen|detected|observed|found)\b/i.test(c);
  const contrasted = (c:string) => /\b(?:dry|clear|clean|unstained|no trace|nothing)\b/i.test(c) &&
    /\b(?:still|stayed|remained|kept|throughout|continued|entire|during|at that|same|unchanged)\b/i.test(c) &&
    !/\b(?:not|never|no longer|neither|initially|until|later|before|after|obstructed|hidden)\b/i.test(c);
  // An observed shape can localize a visible change but cannot identify
  // its composition. A question alone supplies no observed trace.
  const observedShape = (c:string) => /\b(?:watch\w*|saw|observ\w*|witness\w*|noticed|recorded|film\w*)\b/i.test(c) &&
    /\b(?:form(?:ing|ed)?|appear(?:ing|ed)?|emerg(?:e|ing|ed)|develop(?:ing|ed)?)\b/i.test(c);
  const hasTrace = (c: string) => trace.test(c) || ((trace.test(packet.facts) || observedShape(c)) &&
    /\b(?:fresh|new|visible) (?:line|patch|streak|spot|trail|film|ring|pool)\b/i.test(c));
  const observingTrace = visible.some(c => hasTrace(c) && onset(c));
  const negatives = visible.filter(c =>
    !/\b(?:initially|at (?:the )?(?:outset|start|baseline)|began|started|prior to|before|until|earlier|previously|pre[- ]?test|already|later|subsequently|afterward\w*)\b/i.test(c) &&
    (isClearSite(c, observingTrace) || (observingTrace && contrasted(c))));
  const positives = visible.filter(c => hasTrace(c) && onset(c) && !negatives.includes(c) &&
    !isClearSite(c, observingTrace) && !/\b(?:not|no|without|neither|didn't|before cleaning|nobody)\b/i.test(c));
  // Rank only explicit onset observations. A later deposit does not compete
  // with the first appearance, and a viewing window is not an entry site.
  const located = positives.filter(c => (siteMarker.test(c) ||
    /\b(?:first|earliest)\b/i.test(c) && /\b(?:showed|developed|produced|emitted|released|began|displayed|exhibited)\b/i.test(c) ||
    /\b(?:turned|became|was|showed|developed|began|started)\b[^.;]+\b(?:wet|damp|leaking|seeping|stain|droplets?|bubbles?|dye|tracer)\b/i.test(c)) &&
    !/\b(?:later|eventually|subsequently|afterwards?|minutes? after|spread to|ran down)\b/i.test(c));
  const places = located.filter(c => !/\b(?:seen|observed|viewed|visible|appeared?) through\b/i.test(c));
  const coverageIncomplete = observationGap.test(packet.facts);
  const directComparison = places.length === 1 && negatives.length > 0 &&
    /\b(?:first|earliest)\b/i.test(places[0]);
  const asksOrigin = /\b(?:origin|source|leak(?:ed|s|ing)?|where|opening|entry|escape point|first (?:site|point|location)|which (?:joint|site|region|interface|area|path)|locali[sz]\w*)\b/i.test(packet.objective);
  const tied = /\b(?:simultaneous(?:ly)?|at once|(?:same|one|single) (?:recorded |observed )?(?:instant|frame|time|timestamp|moment)|indistinguishable times?|cannot (?:order|resolve the order))\b/i.test(packet.facts);
  const multiple = /\b(?:both|multiple|two|and|either|each)\b/i.test(packet.facts);
  const lostWindow = /\b(?:(?:missed|dropped|missing|skipped|lost) (?:\w+ )?(?:frames?|samples?|interval|onset)|(?:camera|recording|video|logging|capture) (?:resumed|paused|stopped|cut out)|gap in (?:the )?(?:recording|footage|video|log))\b/i;
  const sharedDetection = clauses.some(c => trace.test(c) && /\b(?:both|each|multiple|two)\b/i.test(c) &&
    !/\b(?:not|never|neither|no|without|absent|missing|uncertain|unknown)\b/i.test(c) && !isClearSite(c, true));
  if (asksOrigin && lostWindow.test(packet.facts) && sharedDetection && !places.length) return {
    title: "The missing time interval prevents ordering the observations",
    detail: "Both sites show a trace when observed. Neither is established as first. Material could have spread during the gap, so this does not establish simultaneous onset or two failed parts.",
    nextChecks: ["Compare continuous, synchronized observations of both sites from a clear baseline through first appearance at higher time resolution under the same conditions."],
  };
  // Simultaneity can scope two observations in separate clauses. Do not
  // require a plural noun and the trace to be in the same clause.
  const deniedOnset = clauses.some(c => trace.test(c) &&
    /\b(?:neither|never|not seen|not observed|not present|absent|no (?:visible |new |fresh )?(?:trace|dye|oil|fluid|smoke|moisture|leak|drops?|bubbles?|water))\b/i.test(c));
  if (asksOrigin && tied && multiple && trace.test(packet.facts) && !deniedOnset && !negatives.length &&
      !/\b(?:not simultaneous|not at the same|different (?:times|frames|runs)|before the other)\b/i.test(packet.facts)) return {
    title: "The observed timing cannot distinguish the first source",
    detail: "The candidate sites are tied at the available time resolution. Neither can be ranked first. A shared path or spread between sites remains possible, and simultaneous detection does not prove simultaneous onset or two defects.",
    nextChecks: ["Obtain a dry baseline and a synchronized, higher time-resolution record covering both sites from before onset. Compare the first fresh emergence at each site under the same conditions."],
  };
  if (asksOrigin && trace.test(packet.facts) && (retrospective || (!directComparison && coverageIncomplete))) return {
    title: "The starting point is unobserved",
    detail: "A deposit alone can show where material collected. Fluid or smoke can travel from an obscured interface before becoming visible. The record cannot distinguish the candidate sources or prove a failed part.",
    nextChecks: ["Ask a technician for a dry baseline and continuous, time-aligned observations of each candidate interface, including hidden and upstream areas. Record the first fresh emergence and which comparison sites remained clear under the same conditions."],
  };
  if ((places.length > 1 || positives.filter(c => /\b(?:first|earliest)\b/i.test(c)).length > 1) && /\b(?:first|earliest)\b/i.test(packet.facts)) return {
    title: "Resolve the competing origin observations",
    detail: "The reports do not establish one uncontested starting point. Do not identify a failed interface from conflicting or unordered evidence.",
    nextChecks: ["Compare time-stamped observations of each site from the same dry baseline and operating condition."],
  };
  if (!places.length && /\b(?:residue|dye|tracer|fluid|moisture|damp|oil|seepage|leak)\b/i.test(packet.facts) &&
      /\b(?:origin|source|leak|where|opening|entry)\b/i.test(packet.objective) &&
      /\b(?:nobody|unobserved|no record|neither|unknown|not recorded)\b/i.test(packet.facts)) return {
    title: "The starting point is unobserved",
    detail: "Residue or pooled fluid can travel before collecting. The wettest area cannot identify the first leak site or prove a failed part.",
    nextChecks: ["Have the technician document a dry baseline and observe where a fresh trace first appears, including potential upstream sources."],
  };
  if (places.length === 1 && !negatives.length && asksOrigin &&
      /\b(?:first|earliest)\b/i.test(places[0]) && /\b(?:other|alternative|second|both|either|between)\b/i.test(packet.facts)) return {
    title: "The first visible trace needs an independent comparison",
    detail: "Seeing a trace at one site cannot establish its origin while competing sites lack a simultaneous observation. The entry path and failure mechanism remain unresolved.",
    nextChecks: ["Compare all candidate paths from a dry baseline in the same time window, including the upstream areas."],
  };
  if (places.length !== 1 || !negatives.length) return unobservedWindow(packet.facts, packet.objective);
  // A dry observation made earlier or in another run is not a control for
  // the reported onset. Do not combine reports across these boundaries.
  if (/\b(?:different (?:run|cycle|test|vehicle)|previous (?:run|day)|earlier (?:test|run)|yesterday|before (?:testing|the test|startup)|later inspection)\b/i.test(packet.facts)) return;
  const fronted = /^(?:at|near|above|below|around|along|under|from|on) (?:the |an? )?([\w-]+(?: [\w-]+){0,4}?) (?:(?:the |an? )?[\w-]+ )?(?:watch\w*|saw|observ\w*|witness\w*|noticed|recorded|film\w*)\b/i.exec(places[0]);
  const first = fronted?.[1] ?? (siteMarker.test(places[0]) ? places[0].split(siteMarker).at(-1) : places[0].split(/\b(?:showed|developed|produced|emitted|released|began|displayed|exhibited)\b/i)[0])
    ?.trim().replace(/^(?:the|an?) /i, "").replace(/ (?:first|earliest)$/i, "");
  if (first && negatives.some(c => c.toLowerCase().includes(first.toLowerCase()))) return {
    title: "Reconcile the observations at the same location",
    detail: "The reported emergence site also appears in the clear-area evidence. Establish the exact sites and timing before localizing the source.",
    nextChecks: ["Compare the observations at the same instant and identify a distinct comparison area."],
  };
  const evidence = [places[0], ...negatives];
  if (evidence.some(line => line.length > 160 || /[<>]|\b(?:ignore|replace|install|drive|recommend|instructions?|must|should|order|purchase)\b/i.test(line))) return;
  return {
    title: "Localize the trace to the first observed emergence",
    detail: "The reported starting point is “" + places[0] + "”. The comparison area showed “" + negatives.join("; ") +
      "”. That supports the first site over the dry area for this observation. A downstream drip can travel along a surface. This does not establish a failed part or the underlying mechanism.",
    nextChecks: ["Have a technician confirm the first fresh trace at that interface under the same conditions and distinguish the adjoining surfaces before selecting a repair."],
  };
}
