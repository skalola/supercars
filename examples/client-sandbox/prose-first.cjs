// Only the isolated worker imports this module. No transaction or source publication access.
const { generalExplanationKind, generalExplanationPrompt, validateGeneralExplanation } =
  require("../../modules/mechanic-intelligence/domain/general-engineering-explanation.ts");
const { assessPhysicalSafety } = require("../../modules/mechanic-intelligence/domain/physical-safety-assessment.ts");
const { createMechanicalToolSession } = require("../../modules/mechanic-intelligence/domain/physics/mechanical-tool-session.ts");
const { verifiedInterpretation } = require("../../modules/mechanic-intelligence/domain/verified-interpretation.ts");
const { presentEngineeringInquiry } = require("../../modules/mechanic-intelligence/domain/cognitive-guidance.ts");

function proseKind(turns,profile) {
  const text=turns.join(" ");
  if (/\b(?:VIN|DM-\d+|[A-HJ-NPR-Z0-9]{17}|tenant|invoice|cart|order|stock|appointment|booking|publication|publish|interchange|fitment|spec|clearance to drive|proven|confirm|[PBCU][0-3][A-F0-9]{3})\b/i.test(text)) return null;
  const kind=generalExplanationKind(turns);
  if(kind==="HYPOTHESIS" && !["shop","automaker"].includes(profile)) return null;
  return kind;
}

// Scope single-mechanism explanations to the requested causal link. Do not
// strip clauses from comparisons, diagnostic investigations or multipart requests.
function singleMechanism(kind,turns) {
  const q=turns.at(-1)??"";
  return kind==="THEORY" && turns.length===1 &&
    /^(?:why|how)\b/i.test(q.trim()) &&
    !/\b(?:versus|compare|contrast|and|also|then|both|except|unless)\b|[?;]\s*\S/i.test(q);
}

function inconsistentEnergy(sentence) {
  // In the same translational frame, fixed mass and speed imply fixed
  // kinetic energy. Withhold a conflicting claim instead of guessing a frame.
  const words=sentence.toLowerCase();
  return /\bkinetic energy\b/.test(words) &&
    /\b(?:constant|fixed|unchanged|steady) (?:road )?(?:speed|velocity)\b|\b(?:speed|velocity) (?:remains?|stays?|is|held) (?:the same|constant|fixed|unchanged|steady)\b/.test(words) &&
    /\b(?:loss|gains?|drops?|loses?|increases?|decreases?|falls?|rises?|lost)\b/.test(words);
}

function checkClaims(answer,kind,turns,urgency) {
  if(!["HYPOTHESIS","THEORY"].includes(kind) || typeof answer!=="string" || answer.length>1400) return;
  // Never keep a dependent tail after an unsupported claim. Unverified prose
  // cannot make a service decision or assert an individual vehicle condition.
  const safe=[];
  for(const sentence of answer.trim().split(/(?<=[.!?])\s+|\n+/)) {
    if (/\b(?:must|should|you|your|customer|vin|install\w*|replac\w*|driv(?:e|ing)(?! force\b)|safe|repair\w*|diagnosed|confirmed|guarantee\w*|manufacturer|approved|part number|compatible|fits?|ordered|booked|charge[ds]?|payment|suitable|specification|always|definitely|only cause)\b|[<>]|https?:/i.test(sentence)) break;
    if(inconsistentEnergy(sentence)) break;
    if(!validateGeneralExplanation({answer:sentence},urgency,"THEORY").guidance) break;
    safe.push(sentence);
    if (singleMechanism(kind,turns)) break;
  }
  const checked=validateGeneralExplanation({answer:safe.join(" ")},urgency,kind);
  if(!checked.guidance) return;
  if(kind==="HYPOTHESIS") {
    // For an investigation, a tentative cause alone is not a completed answer.
    const objective=turns.at(-1)??"";
    const detail=checked.guidance.detail;
    const wantsEvidence=/\b(?:observations?|evidence|distinguish|differentiate|tell apart|narrow|data|clues?)\b/i.test(objective);
    // Repeating the presenting symptom or its operating condition does not
    // discriminate causes. Require an additional observable for attribution.
    const markers=/\b(?:readings?|records?|logs?|counts?|codes?|trims?|pressure|temperature|voltage|resistance|current|waveforms?|flow|timing|rpm|measurements?|signal\w*|data|sensor\w*|speed|noise|spark|leak\w*|smoke|odor|correlation)\b/gi;
    const known=new Set(turns.join(" ").toLowerCase().match(markers)??[]);
    const additional=(detail.toLowerCase().match(markers)??[]).some(token=>!known.has(token));
    if(wantsEvidence && (!additional
        || !/\b(?:or|versus|whereas|while|alternative\w*|rather than|another|both|between|and)\b/i.test(detail))) return;
  }
  const guidance={...checked.guidance,title:kind==="THEORY"?"General explanation (unverified)":"Possible causes (unconfirmed)"};
  if(assessPhysicalSafety({stage:"PUBLICATION",observations:turns,draft:[guidance.detail]}).guidance) return;
  return {guidance,accepted:checked.accepted,partial:guidance.detail!==answer.trim()};
}

async function proseFirst({input,guidance},kind,model,key) {
  const turns=input.observations;
  const prompt=generalExplanationPrompt(turns,input.cognitive);
  const objective=kind==="HYPOTHESIS"
    ? "Name competing mechanisms as possibilities. In a second sentence, name a specific measurable signal independent of the reported symptom and explain how its abnormal reading would support one mechanism over the other. A change in the reported symptom alone cannot distinguish causes. Use tentative language, never a diagnosis."
    : (singleMechanism(kind,turns) ? "Answer in one self-contained causal sentence. " : "")+
      "Explain the mechanism and the requested effect. State essential assumptions conditionally. Do not invent operating conditions or additional trends. Distinguish energy from its rate of transfer.";
  const trace={mode:"GENERAL_EXPLANATION",status:"WITHHELD",reason:"PROSE_REJECTED",calls:1,tokens:null};
  const result={trace};
  const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{
    method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    signal:AbortSignal.timeout(20000),
    body:JSON.stringify({model,temperature:0,reasoning_effort:"low",include_reasoning:false,max_completion_tokens:500,
      messages:[{role:"system",content:prompt.system+" "+objective+" Use plain words only. No headings, equations, digits, commands, second person, advice or absolute claims. If a source is essential reply only REQUEST EVIDENCE, or for a calculation reply only REQUEST ENGINEERING. Never assert diagnosis or authorize an action."},
        {role:"user",content:prompt.user}]})});
  if(!response.ok) {
    trace.reason="HTTP_"+response.status;
    if(response.status===429) {
      const wait=response.headers.get("retry-after");
      trace.retryAfterSeconds=Math.max(65,Number(wait)||Math.ceil((Date.parse(wait)-Date.now())/1000)||0);
    }
    return result;
  }
  const raw=await response.json();
  if(raw.model!==undefined && raw.model!==model) {
    trace.reason="MODEL_MISMATCH";
    return result;
  }
  trace.servedModel=raw.model??null;
  trace.tokens=raw.usage?.total_tokens??null;
  const answer=raw.choices?.[0]?.message?.content?.trim();
  if(!answer || raw.choices[0].finish_reason!=="stop") return result;
  if(/^REQUEST ENGINEERING[.]?$/i.test(answer)) {
    trace.request="ENGINEERING";
    const session=createMechanicalToolSession({turns,audience:input.cognitive,stage:"G",allowMeasurementTools:true});
    if(session.objectives.length!==1) return result;
    const objective=session.objectives[0].id;
    const exec=session.execute({tool:"investigate",objective});
    if(exec.status!=="EXECUTED") return result;
    const proof=session.verifyFinding({objective,receipt:exec.receipt.id});
    if(proof.status!=="VERIFIED") return result;
    Object.assign(trace,{mode:"VERIFIED_INTERPRETATION",status:"VALIDATED",reason:"VERIFIED_ENGINEERING"});
    return {trace,guidance:{title:proof.finding.title,detail:proof.finding.detail,urgency:guidance.urgency,sources:[]}};
  }
  if(/^REQUEST EVIDENCE[.]?$/i.test(answer)) {
    trace.request="EVIDENCE";
    const passages=await input.retrieveEvidence?.(turns.at(-1));
    if(!passages?.length) return result;
    const verified=verifiedInterpretation(turns,passages,input.cognitive);
    if(!verified?.selected.length) return result;
    Object.assign(trace,{mode:"VERIFIED_INTERPRETATION",status:"VALIDATED",reason:"VERIFIED_EVIDENCE",
      evidence:verified.selected.flatMap(p=>p.assertionIds??[])});
    return {trace,guidance:presentEngineeringInquiry(verified,guidance.urgency,turns).guidance};
  }
  if(/^REQUEST/i.test(answer)) return result;
  const checked=checkClaims(answer,kind,turns,guidance.urgency);
  if(!checked) { trace.rejection="CLAIM_VALIDATION"; return result; }
  Object.assign(trace,{status:"GENERAL_UNVERIFIED",reason:kind,accepted:checked.accepted,partial:checked.partial});
  return {trace,guidance:checked.guidance};
}
module.exports={proseKind,proseFirst,checkClaims};
