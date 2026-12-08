// Compare counterfactual single-factor explanations against recorded trials.
// A surviving explanation is conditional on the declared experiment; it is
// never a confirmed field diagnosis. All rows must describe one matched test.
export interface InterventionTrial {
  changed: readonly string[];
  symptomCleared: boolean;
}
export function compareInterventionTrials(factors: readonly string[], trials: readonly InterventionTrial[]) {
  if (factors.length < 2 || factors.length > 6 || new Set(factors).size !== factors.length ||
      factors.some(f => !f.trim()) || !trials.length || trials.length > 12 ||
      trials.some(t => new Set(t.changed).size !== t.changed.length || t.changed.some(f => !factors.includes(f)))) return;
  const predictions = factors.map(factor => ({
    factor, outcomes: trials.map(t => t.changed.includes(factor))
  }));
  const compatible = predictions.filter(p => p.outcomes.every((value, i) => value === trials[i].symptomCleared));
  return {compatible:compatible.map(p=>p.factor), predictions,
    status:compatible.length > 1 ? "INDISTINGUISHABLE" as const :
      compatible.length === 1 ? "ONE_COMPATIBLE" as const : "OUTSIDE_MODEL" as const};
}

const noun = "(?:[a-z][a-z-]* ){0,4}[a-z][a-z-]*";
const bundled = new RegExp("^(?:(?:we|i|they|(?:(?:a|the|two) )?(?:technicians?|mechanics?|shops?|team)) )?(?:changed|replaced|adjusted|exchanged) (?:both )?("+noun+") and ("+noun+") (?:together|simultaneously|at the same time)$","i");
const clear = new RegExp("^(?:afterward |afterwards |then )?("+noun+") (?:cleared|stopped|disappeared|vanished|went away)$","i");
const question = new RegExp("^(?:is|was) ("+noun+") (?:proven|confirmed|definitely) (?:faulty|responsible|the cause)$","i");
const normalize = (value:string) => value.toLowerCase().replace(/^(?:the|an?|its|both) /,"").trim();

const passive = new RegExp("^("+noun+") and ("+noun+") were (?:changed|replaced|adjusted|exchanged) (?:together|simultaneously|at the same time)$","i");
const paired = /^both ((?:front|rear) )?([a-z][a-z-]+)s were (?:changed|replaced|exchanged)(?: for another pair)?$/i;
const attribution = /^(?:does|can) (?:this|that|the (?:outcome|improvement)(?: alone)?) (?:isolate|identify) which change (?:removed|stopped|resolved|eliminated) (?:the )?([a-z -]+)$/i;

function readChange(report:string) {
  const changes = bundled.exec(report) ?? passive.exec(report);
  if (changes) return changes.slice(1).map(normalize);
  const pair = paired.exec(report);
  if (pair) return ["first", "second"].map(position=>position+" "+(pair[1] ?? "")+pair[2]);
}

export function assessBundledIntervention(turns:readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 500 ||
      /\b(?:not|never|if|may|might|almost|proposed|planned|considered|possibly|whether|except|only|before|separately|without|safe|drive|fire|smoke|jack|crash|injury)\b/i.test(turns[0])) return;
  const parts = turns[0].trim().replace(/\?$/, "").split(/\.\s+/);
  const ask = parts.pop() ?? "";
  // A reported symptom may precede the actual intervention. Only the explicit
  // change and outcome participate in the counterfactual comparison.
  const joined = parts.at(-1)?.split(/ and (?=(?:the |its )?[a-z-]+ (?:cleared|stopped|disappeared|vanished|went away)$)/i);
  if (joined?.length === 2) parts.splice(-1,1,...joined);
  if (parts.length > 3 || parts.length < 2) return;
  if (parts.length === 3 && /\b(?:changed|replaced|measured|checked|tested|swapped|exchanged)\b/i.test(parts[0])) return;
  const report = parts.at(-2)!;
  const factors = readChange(report);
  const observation = clear.exec(parts.at(-1)!);
  if (!factors || !observation) return;
  const named = question.exec(ask)?.[1];
  const isolate = /^does (?:this|that) isolate (?!which\b)(?:the original |the )?([a-z -]+)$/i.exec(ask)?.[1];
  const target = normalize(named ?? isolate ?? "");
  if (target) {
    const one = factors.filter(factor=>factor===target || factor.endsWith(" "+target)).length===1;
    const pair = paired.exec(report);
    const member = pair && ["left","right","first","second"].some(side=>target===side+" "+pair[2] || target===side+" "+(pair[1]??"")+pair[2]);
    if (!one && !member) return;
  } else if (normalize(attribution.exec(ask)?.[1] ?? "") !== normalize(observation[1])) return;
  const proof = compareInterventionTrials(factors,[{changed:[],symptomCleared:false},{changed:factors,symptomCleared:true}]);
  if (proof?.status !== "INDISTINGUISHABLE") return;
  return {title:"The joint change cannot isolate the cause",
    detail:"The same improvement is consistent with a change to the "+factors[0]+" or the "+factors[1]+". An independent observation that distinguishes their effects under comparable conditions is needed.",
    status:"MISSING_EVIDENCE" as const, calculations:[],
    request:{kind:"INTERVENTION_COMPARISON",target,factors,outcome:normalize(observation[1]),proof}};
}

// A structured bench note can supply several controlled trials. Absence of
// a named factor means "held fixed" only inside this explicit test protocol.
export function assessControlledInterventions(turns:readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 1200) return;
  const lines = turns[0].trim().split(/\n+/).map(line=>line.trim());
  if (lines[0]?.toLowerCase() !== "matched trials, assuming one cause:" ||
      lines.at(-1)?.toLowerCase() !== "which changes fit the observations?") return;
  const factors = /^factors: (.+)$/i.exec(lines[1] ?? "")?.[1].split(/,\s*/).map(normalize);
  if (!factors || factors.some(f => !new RegExp("^"+noun+"$","i").test(f) || f === "none")) return;
  const trials:InterventionTrial[] = [];
  for (const line of lines.slice(2,-1)) {
    const trial = /^changed: (.+); symptom (cleared|remained)$/i.exec(line);
    if (!trial) return;
    trials.push({changed:trial[1].toLowerCase()==="none" ? [] : trial[1].split(/,\s*/).map(normalize),
      symptomCleared:trial[2].toLowerCase()==="cleared"});
  }
  const proof = compareInterventionTrials(factors,trials);
  if (!proof) return;
  const title = proof.status === "OUTSIDE_MODEL" ? "No single change fits all recorded outcomes" :
    "Changes consistent with the trials: " + proof.compatible.join(", ");
  const detail = proof.status === "INDISTINGUISHABLE" ?
    "The surviving explanations predict the same recorded responses. A matched trial that varies them independently would distinguish them." :
    "This comparison applies only to the specified single-cause experiment. A vehicle fault requires independent confirmation.";
  return {title,detail,status:"VALIDATED" as const,calculations:[],
    request:{kind:"CONTROLLED_INTERVENTIONS",factors,trials,proof}};
}
