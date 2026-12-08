import { compareInterventionConditions } from "./intervention-result";

const dimensions = {
  temperature: {warm:/\b(?:warm|hot)\b/i, cold:/\bcold\b/i},
  load: {loaded:/\bunder load\b/i, unloaded:/\b(?:unloaded|no.load)\b/i},
  operation: {idle:/\bidl(?:e|ing)\b/i, acceleration:/\b(?:acceleration|accelerating)\b/i}
};

function conditions(statement:string) {
  const result:Record<string,string> = {};
  for (const [dimension,values] of Object.entries(dimensions)) {
    const matches = Object.entries(values).filter(([,pattern]) => pattern.test(statement));
    if (matches.length > 1) return;
    if (matches.length) result[dimension] = matches[0][0];
  }
  return result;
}

function unmatchedRetest(facts:string[], ask:string) {
  if (!/\b(?:repair|fix|retest|corrected|resolved)\b/i.test(ask) ||
      !/\b(?:verify|verified|confirm|confirmed|prove|proven|establish)\b/i.test(ask)) return;
  const original = facts.filter(s => /\b(?:occurred|happened|appeared|present) only\b/i.test(s) &&
    !/\b(?:not|never|no)\b/i.test(s));
  const retest = facts.filter(s => /\b(?:test|retest|retested)\b/i.test(s) &&
    /\b(?:absent|disappeared|did not (?:occur|return|recur)|didn't (?:occur|return|recur))\b/i.test(s));
  if (original.length !== 1 || retest.length !== 1 || original[0] === retest[0] || facts.length !== 2) return;
  const symptom = /([a-z-]+) (?:occurred|happened|appeared|was present) only/i.exec(original[0])?.[1];
  const subject = /([a-z-]+) (?:was absent|disappeared|did not|didn't)/i.exec(retest[0])?.[1];
  if (!symptom || !subject || ![symptom,"it","symptom","noise"].includes(subject.toLowerCase())) return;
  if (subject.toLowerCase() === "noise" && !["tapping","buzz","rattle","knock","noise"].includes(symptom.toLowerCase())) return;
  const baseline=conditions(original[0]), observed=conditions(retest[0]);
  if (!baseline || !observed) return;
  const comparison = compareInterventionConditions({baseline,retest:observed});
  if (comparison === "comparable" || !Object.keys(baseline).length) return;
  const required = Object.values(baseline).join(", ");
  return {title:"The retest does not verify the repair",
    detail:"The symptom was reported under these conditions: "+required+". Its absence in the reported test does not establish its behavior there. Verify the symptom under comparable original operating conditions.",
    status:"MISSING_EVIDENCE" as const,calculations:[],
    request:{kind:"OPERATING_CONDITION_COMPARISON",baseline,retest:observed,comparison}};
}

const reference = /\b(?:relative to|referenced to|with respect to) (?:the )?((?:[a-z][a-z-]* ){0,2}(?:ground|negative|return))\b/i;
function missingReference(facts:string[], ask:string) {
  if (!/\bacross\b/i.test(ask) || !/\b(?:voltage|volts?|\d\s*V)\b/i.test(ask) ||
      !/\b(?:conclude|establish\w*|know|determine|prove|confirm)\b/i.test(ask) || facts.length!==2) return;
  const missing = facts.find(s=>/^(?:no (?:reading|measurement) was (?:taken|made)|(?:we|i) did not measure)\b/i.test(s));
  if (!missing) return;
  const measured = facts.find(s=>s!==missing);
  if (!measured || !/\b\d+(?:\.\d+)?\s*(?:V|volts?)\b/i.test(measured) ||
    /\b(?:nominal|expected|rated|not|no|specification)\b/i.test(measured)) return;
  const used = reference.exec(measured)?.[1].toLowerCase(), needed = reference.exec(missing)?.[1].toLowerCase();
  if (!used || !needed || used===needed) return;
  const referencedDevice = /(?:the )?([a-z-]+) sees .+ across its supply and return\b/i.exec(ask)?.[1];
  const device = referencedDevice?.toLowerCase() ?? /across (?:the |a |an )?([a-z-]+)/i.exec(ask)?.[1].toLowerCase();
  if (!device || !needed.split(" ").includes(device)) return;
  return {title:"The voltage across the device is undetermined",
    detail:"The reading uses "+used+" as its reference. Establish the supply voltage relative to "+needed+" at the same operating point, or measure the offset between those references. Without it, the terminal-to-terminal voltage is unknown.",
    status:"MISSING_EVIDENCE" as const, calculations:[],
    request:{kind:"VOLTAGE_REFERENCE_COMPARISON",reportedReference:used,missingReference:needed}};
}

export function diagnosticEvidenceGap(turns:readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 900 || /\b(?:safe|drive|tow|smoke|fire|jack|injury|high.voltage|how do I|procedure)\b/i.test(turns[0])) return;
  const parts=turns[0].trim().split(/[.!?](?:\s+|$)/).filter(Boolean);
  const ask=parts.pop();
  if (!ask || !turns[0].trimEnd().endsWith("?")) return;
  return unmatchedRetest(parts,ask) ?? missingReference(parts,ask);
}
