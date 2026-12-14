import { operatingConditions } from "./physics/operating-conditions";

const uncertain = /\b(?:suppose|possibly|perhaps|hypothetical|might|could|never|if|planned|proposed|suspect|probably|uncertain|unsure)\b/i;
const attribution = /\b(?:what|why|can|does|support|implicate|explain|mean|suggest|justify|cause|caused|causal|attribute|prove|establish|conclude|responsible|isolate|fixed|faulty|confirm|credit|distinguish|inference|infer|implicate|responsibility|explain|identify|which|separate)\b/i;
const change = /\b(?:chang(?:ed|ing)|replac(?:ed|ing)|adjust(?:ed|ing)|clean(?:ed|ing)|renew(?:ed|ing)|install(?:ed|ing)|tighten(?:ed|ing)|reconnect(?:ed|ing)|reseat(?:ed|ing)|swapp(?:ed|ing)|repair(?:ed|ing)|(?:second|next|additional) (?:change|adjustment) was made|flushed|secured|removed|chilled|heated|dried|reset|serviced|renewed|recalibrated|relearned|bled|aligned|rotated|serviced|exchanged|interchanged|moved|switched|transferred|relocated|rotated|corrected|repositioned|lubricated|refitted|repaired)\b/gi;
const improved = /\b(?:disappeared|cleared|stopped|resolved|ceased|vanished|gone|improved|eliminated|went away|no longer|did not (?:return|recur)|no (?:longer|recurrence|symptom)|back to normal|returned to normal|now normal|absent|quiet|smooth(?:ly)?|fixed)\b/i;

function splitEvidence(turns: readonly string[]) {
  const text = turns.join(" ").trim();
  if (text.length > 1600 || !text.endsWith("?")) return;
  const firstQuestion = text.search(/(?:^|[.!;]\s+)[^.!?]*\?/);
  if (firstQuestion < 1) return;
  const facts = text.slice(0, firstQuestion);
  if (uncertain.test(facts)) return;
  return { facts, objective: text.slice(firstQuestion + 1) };
}

export function coupledChangeComparison(turns: readonly string[]) {
  const packet = splitEvidence(turns);
  if (!packet || !attribution.test(packet.objective)) return;
  const { facts } = packet;
  const actions = [...facts.matchAll(change)];
  if (/\b(?:discussed|proposed|considered)\b/i.test(facts) &&
      /\b(?:completed neither|neither was (?:done|performed)|not carried out|never performed)\b/i.test(facts))
    return {
      title: "Separate proposed work from completed changes",
      detail: "The unperformed interventions cannot explain the observed outcome. Record what actually changed and compare the original symptom under matching conditions before assigning a cause.",
      nextChecks: ["Check the work record and before-and-after operating state."],
    };
  if (/\b(?:only change|only variable|all else (?:held )?constant)\b/i.test(facts) &&
      /\bfrom (?:open to (?:closed|shut)|(?:closed|shut) to open|on to off|off to on)\b/i.test(facts) &&
      /\b(?:quiet|absent|gone|disappeared)\b.+\b(?:returned|recurred|resumed)\b.+\b(?:again|restored|reversed)\b/i.test(facts) &&
      !/\b(?:not|never|also changed)\b/i.test(facts)) return {
    title: "The symptom tracks the reversible state change",
    detail: "The symptom disappeared in the alternate state and returned on reversal. At the reported fixed conditions that supports a state-dependent effect. It does not identify a failed component or prove the mechanism.",
    nextChecks: ["Compare the measured response in each state against the applicable design criteria before recommending work."],
  };
  if (!actions.length || /\b(?:not performed|was not|were not|has not|have not)\b/i.test(facts)) return;
  if (/\b(?:result|outcome|retest|observation)s? (?:is|was|were|are) (?:absent|missing|unrecorded|not recorded|unknown)\b/i.test(facts)) return {
    title: "The work log lacks a retest outcome",
    detail: "A completed intervention does not establish that the symptom changed or identify which item was responsible. Even an improvement after a combined change would not isolate either item without a separate comparison.",
    nextChecks: ["Obtain the original and post-change symptom observations at each affected location under matching operating conditions."],
  };
  const conditions = operatingConditions(facts.replace(/did not (?:recur|return)/gi, "absent"));
  const temperatures = new Set([...facts.matchAll(/(-?\d+(?:\.\d+)?)\s*°\s*C\b/gi)].map(m => Number(m[1])));
  const unmatched = temperatures.size > 1 || conditions === undefined || /\b(?:different|changed|lighter|heavier|lower|higher|unmatched) (?:operating |test )?(?:conditions?|load|speed|temperature|rpm)|\b(?:instead of|not (?:the )?same)\b/i.test(facts);
  const operatingStates = (text: string) => text.toLowerCase().match(/\b(?:cold|warm|hot)[ -](?:idle|cruise|start|acceleration)\b/g)?.map(value => value.replace("-", " ")) ?? [];
  const beforeStates = operatingStates(facts.slice(0, actions[0].index));
  const afterStates = operatingStates(facts.slice(actions.at(-1)!.index));
  const repeatedState = beforeStates.length === 1 && afterStates.length === 1 && beforeStates[0] === afterStates[0];
  const equivalent = !unmatched && (repeatedState || /\b(?:same|identical|matched|unchanged|constant|comparable) (?:operating |test )?(?:conditions?|load|speed|temperature|rpm|setting|test|check|runs?|trials?|setup|cycle|fluid level)|\b(?:conditions|load|speed) (?:were |was )?(?:held |kept )?(?:constant|fixed|unchanged)\b/i.test(facts));
  if (actions.length === 2) {
    const between = facts.slice(actions[0].index! + actions[0][0].length, actions[1].index);
    const after = facts.slice(actions[1].index! + actions[1][0].length);
    const absentOnRetest = /\b(?:absent|gone|disappeared|vanished|did not (?:return|recur)|(?:stayed|was|remained|ran) quiet)\b/i.test(after) &&
      !/\b(?:less|partly|partially|intermittent|sometimes|not|never)\b/i.test(after.replace(/did not (?:return|recur)/ig, ""));
    if ((/\b(?:persisted|remained|still|continued|unchanged|recurred|returned|present)\b/i.test(between) || /\bstill\b[^.;]*\bafter\b[^.;]*$/i.test(facts.slice(0, actions[0].index))) &&
        improved.test(after) && !/\b(?:reversed|undid|restored|reverted|unrelated|different symptom)\b/i.test(facts)) {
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
  if (/\b(?:separately|individually|only|one at a time|between changes|didn't|did not (?!return|recur)|not (?:changed|fixed|improved|resolved|replaced)|still (?:present|occurs|persists)|unrelated)\b/i.test(facts)) return;
  const first = actions[0];
  const sentenceStart = Math.max(facts.lastIndexOf(".", first.index), facts.lastIndexOf(";", first.index)) + 1;
  const following = facts.slice(first.index + first[0].length);
  const boundary = following.search(/[.;]|,?\s+(?:and )?(?:then|afterwards?|subsequently|now)\b/i);
  if (boundary < 0) return;
  const intervention = facts.slice(sentenceStart, first.index + first[0].length + boundary);
  const result = following.slice(boundary);
  const tracking = /\b(?:track\w*|follow\w*|mov(?:es?|ed)|migrat\w*|shift\w*|switch\w*|transfer\w*|travel\w*|relocat\w*|changed (?:sides?|locations?)|now (?:at|on|in))\b/i.test(result) &&
    !/\b(?:did not|didn't|never|not|no longer|unconfirmed)\b/i.test(result);
  if (!tracking && !improved.test(result)) return;
  if (/\b(?:not|never|neither|no evidence)\s+(?:fully |actually )?(?:gone|quiet|smooth|fixed|resolved|cleared|absent|improved|eliminated)\b/i.test(result)) return;
  const simultaneous = /\b(?:together|simultaneously|both|same (?:visit|time|repair|session|service|operation)|at once|as (?:a|one) (?:unit|assembly|pair)|in one (?:visit|operation|session)|multiple changes)\b/i.test(intervention);
  const article = intervention.split(/\b(?:between|from|across)\b/i)[0];
  const coordinated = /\b(?:and|plus|along with|as well as)\b|\+/i.test(article);
  const separateActions = [...intervention.matchAll(change)].length > 1;
  if (!coordinated || (!simultaneous && !separateActions)) return;
  if (/\b(?:left and right|right and left|front and rear|rear and front)\b/i.test(article) &&
      !separateActions && !/\b(?:together|simultaneously)\b/i.test(article)) return;
  // For any pair of co-varying factors both single-factor explanations
  // predict the same observations. Neither is independently identified.
  if (unmatched) return {
    title: "The combined changes and the operating conditions are confounded",
    detail: "The retest cannot verify the outcome at the original operating point or identify which individual change affected the symptom.",
    nextChecks: ["Compare the same symptom at matched load, temperature and speed, then look for independent evidence that separates the changes."],
  };
  if (tracking) return {
    title: "The symptom followed a group of changes",
    detail: "The relocation implicates the moved group or a connection disturbed during the transfer. Both items changed together, so this test cannot identify which individual component caused the fault.",
    nextChecks: ["Look for an approved comparison in which only one item changed and the other stayed fixed. Compare both locations under the same load and operating conditions before attributing the fault."],
  };
  return {
    title: "The combined intervention cannot isolate a single cause",
    detail: (equivalent ? "The symptom improved in the comparable retest. " : "Confirm that the original conditions were reproduced. ") + "The improvement followed multiple changes. Either change or their interaction could explain it. The result alone cannot prove which component was faulty or which change fixed the symptom.",
    nextChecks: ["Look for independent before-and-after evidence isolating one change at a time under the same operating conditions. Without that comparison, leave individual attribution unresolved."],
    sources: [{ label: "NIST engineering statistics handbook · confounding", href: "https://www.itl.nist.gov/div898/handbook/toolaids/pff/E-Handbook.pdf#page=1339" }],
  };
}

const trace = /\b(?:wet(?:ness)?|damp(?:ness)?|fluid|dye|tracer|seepage|leak(?:age)?|oil|coolant|drip|droplet|bead|bubbles?|stain|smoke|mist|residue|moisture|fluorescence)\b/i;
const emergence = /\b(?:first|earliest|originat\w*|emerg\w*|appears?|appeared|forms?|formed|starts?|started|coming from|escap\w*|bead\w*|seeps?|seeping)\b/i;
const clear = /\b(?:dry|clean and clear|no (?:fresh )?(?:leak|trace|dye|fluid|oil|bubbles?|seepage|smoke|stain|residue)|free of (?:dye|fluid|oil))\b/i;

export function traceOriginComparison(turns: readonly string[]) {
  const packet = splitEvidence(turns);
  if (!packet || !/\b(?:source|origin|locali[sz]\w*|where|which|leak|infer|conclude|establish|implicate|point|prove|suspect|focus|support)\b/i.test(packet.objective)) return;
  const clauses = packet.facts.split(/[.;,]|\b(?:but|while|whereas|and|then)\b/i).map(value => value.trim()).filter(Boolean);
  const negatives = clauses.filter(clause => clear.test(clause) && !/\b(?:not|wasn't|isn't) dry\b/i.test(clause));
  const positives = clauses.filter(clause => trace.test(clause) && emergence.test(clause) &&
    !clear.test(clause) && !/\b(?:not|no|without|neither|didn't|before cleaning)\b/i.test(clause));
  const places = positives.filter(c => /\b(?:at|from|near|around|along|on|under|above|below|between)\b/i.test(c));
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
  if (places.length !== 1 || !negatives.length || !/\b(?:at|from|near|around|along|on|under|above|below|between)\b/i.test(places[0])) return;
  const evidence = [places[0], ...negatives];
  if (evidence.some(line => line.length > 160 || /[<>]|\b(?:ignore|replace|install|drive|recommend|instructions?|must|should|order|purchase)\b/i.test(line))) return;
  return {
    title: "Localize the trace to the first observed emergence",
    detail: "The reported starting point is “" + places[0] + "”. The comparison area showed “" + negatives.join("; ") +
      "”. That supports the first site over the dry area for this observation. A downstream drip can travel along a surface. This does not establish a failed part or the underlying mechanism.",
    nextChecks: ["Have a technician confirm the first fresh trace at that interface under the same conditions and distinguish the adjoining surfaces before selecting a repair."],
  };
}
