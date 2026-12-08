import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { compareInterventionConditions } from "./intervention-result";

const dimensions = {
  temperature: {warm:/\b(?:warm|hot)\b/i, cold:/\bcold\b/i},
  load: {loaded:/\b(?:under load|uphill|loaded pull|climb)\b/i, unloaded:/\b(?:unloaded|no.load)\b/i},
  operation: {idle:/\bidl(?:e|es|ing)\b/i, acceleration:/\b(?:acceleration|accelerating)\b/i}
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
  const original = facts.filter(s => /\b(?:occurs?|occurred|happens?|happened|appears?|appeared|present) only\b/i.test(s) &&
    !/\b(?:not|never|no)\b/i.test(s));
  const smooth = /\b(?:runs?|idles?|operates?) (?:normally|smoothly)\b/i;
  const retest = facts.filter(s => smooth.test(s) || /\b(?:test|retest|retested)\b/i.test(s) &&
    /\b(?:absent|disappeared|did not (?:occur|return|recur)|didn't (?:occur|return|recur))\b/i.test(s));
  if (original.length !== 1 || retest.length !== 1 || original[0] === retest[0] || facts.length !== 2) return;
  const symptom = /([a-z-]+) (?:that |which )?(?:occurs?|happens?|appears?|occurred|happened|appeared|was present) only/i.exec(original[0])?.[1];
  const subject = /([a-z-]+) (?:was absent|disappeared|did not|didn't)/i.exec(retest[0])?.[1];
  if (!symptom || (!smooth.test(retest[0]) && (!subject || ![symptom,"it","symptom","noise"].includes(subject.toLowerCase())))) return;
  if (subject?.toLowerCase() === "noise" && !["tapping","buzz","rattle","knock","noise"].includes(symptom.toLowerCase())) return;
  if (smooth.test(retest[0]) && !/\b(?:hesitation|stumble|misfire|surge|vibration|rattle|knock|noise|roughness|shudder)\b/i.test(symptom)) return;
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

// Separate the observations from every question before judging sufficiency.
// A proposed explanation in the question is not an independent measurement.
function indirectObservationGap(text: string) {
  const sentences = text.match(/[^.!?]+[.!?]/g)?.map(sentence => sentence.trim().toLowerCase());
  if (!sentences?.length) return;
  const start = sentences.findIndex(sentence => sentence.endsWith("?"));
  if (start < 1 || sentences.slice(start).some(sentence => !sentence.endsWith("?"))) return;
  const facts = sentences.slice(0,start);
  const questions = sentences.slice(start);
  if (questions.length > 2 || (questions[1] && !/^what (?:independent )?(?:measurement|observation|evidence|check|test)\b/.test(questions[1]))) return;
  const objective = questions.join(" ");
  if (!/\b(?:prove|confirm|establish|tell|enough|infer|verify|mean|evidence|know|show|demonstrate)\b/.test(objective)) return;
  if (/\b(?:if|might|maybe|hypothetical|previously|never|instead|although|but|however)\b/.test(facts.join(" "))) return;
  const gear = /\b(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|[1-9](?:st|nd|rd|th)) gear\b/;
  const command = facts.find(sentence => /\b(?:requested|commanded)\b/.test(sentence) && gear.test(sentence));
  if (command && facts.every(sentence => sentence === command || /^(?:no (?:shaft speeds?|feedback|actual ratio) (?:were|was) (?:logged|recorded|measured)|only the command was (?:logged|recorded))[.!]$/.test(sentence)) &&
      !/\b(?:not|actual|feedback|measured|engaged|ratio|rpm|and|despite)\b/.test(command) &&
      /\b(?:engagement|engaged|engage|obtained|achieved)\b/.test(objective)) {
    return {title:"The requested gear does not verify engagement",
      detail:"A scan-tool command records intent. "+transmissionServiceEvidence.shaftRatio.relationship+" Capture the two shaft speeds together after the shift settles and check that the speed signals are valid.",
      status:"MISSING_EVIDENCE" as const,calculations:[],request:{kind:"COMMAND_VERSUS_MEASURED_GEAR",commandedGear:gear.exec(command)![0]}};
  }
  if (facts.length !== 1 || !/\b(?:tire|tyre|tread)\b/.test(facts[0]) ||
      !/\b(?:feather(?:ed|ing)|saw[- ]?tooth)\b/.test(facts[0]) ||
      /\b(?:not|no|alignment|measured|degrees?|toe|and|after)\b/.test(facts[0]) ||
      !/\btoe(?:[- ](?:in|out))?\b/.test(objective) ||
      !/\b(?:positive|negative|sign|direction|toe[- ]in|toe[- ]out)\b/.test(objective)) return;
  return {title:"Tread wear alone does not establish toe direction",
    detail:"Feathering is a reason to check alignment. Measure left and right individual toe on the affected axle in the same alignment setup, then check total toe and the equipment’s sign convention before calling it toe-in or toe-out.",
    status:"MISSING_EVIDENCE" as const,calculations:[],request:{kind:"TREAD_WEAR_VERSUS_ALIGNMENT"}};
}

export function diagnosticEvidenceGap(turns:readonly string[]) {
  if (turns.length !== 1 || turns[0].length > 900 || /\b(?:safe|drive|tow|smoke|fire|jack|injury|high.voltage|how do I|procedure)\b/i.test(turns[0])) return;
  const parts=turns[0].trim().split(/[.!?](?:\s+|$)/).filter(Boolean);
  const ask=parts.pop();
  if (!ask || !turns[0].trimEnd().endsWith("?")) return;
  const firstQuestion = turns[0].match(/(?:^|[.!]\s+)([^.!?]+\?)/)?.[1];
  const trailing = firstQuestion ? turns[0].slice(turns[0].indexOf(firstQuestion)+firstQuestion.length).trim() : "";
  const retestFacts = firstQuestion && (!trailing || /^(?:what (?:is missing|else is needed)|which conditions? (?:is|are) missing)\?$/i.test(trailing)) ? turns[0].split(firstQuestion)[0].trim().split(/[.!](?:\s+|$)/).filter(Boolean) : parts;
  return indirectObservationGap(turns[0]) ?? unmatchedRetest(retestFacts,firstQuestion ?? ask) ?? missingReference(parts,ask);
}
