// A bounded single-path control experiment. Labels refer to observed signal
// stages, never to a failed part. An inferred location is a hypothesis only.
export const stages = ["drive","response","feedback"] as const;
type Stage = typeof stages[number];
export type Signals = Partial<Record<Stage,boolean>>;
const hypotheses = ["drive","response","feedback","none"] as const;
type Hypothesis = typeof hypotheses[number];
type Episode = {label:Hypothesis;values:Record<Stage,boolean>};
export type ControlProgram = {stop:Hypothesis} | {measure:Stage;present:ControlProgram;absent:ControlProgram};

function investigate(rows:Episode[], remaining:readonly Stage[]):ControlProgram {
  if (rows.every(row=>row.label===rows[0].label)) return {stop:rows[0].label};
  // Select the observation that minimizes the largest remaining hypothesis set.
  const choices=remaining.map(measure=>{
    const present=rows.filter(row=>row.values[measure]);
    const absent=rows.filter(row=>!row.values[measure]);
    return {measure,present,absent};
  }).filter(choice=>choice.present.length && choice.absent.length)
    .sort((a,b)=>Math.max(a.present.length,a.absent.length)-Math.max(b.present.length,b.absent.length));
  if (!choices.length) throw Error("Indistinguishable diagnostic experiences");
  const best=choices[0],next=remaining.filter(stage=>stage!==best.measure);
  return {measure:best.measure,present:investigate(best.present,next),absent:investigate(best.absent,next)};
}

export function followControlProgram(program:ControlProgram, signals:Signals) {
  // A downstream positive with a preceding negative contradicts this model.
  if(stages.some((stage,i)=>signals[stage]===false && stages.slice(i+1).some(later=>signals[later]===true))) return {status:"CONFLICT"} as const;
  let node=program;
  for(let depth=0;depth<=stages.length;depth++) {
    if("stop" in node) return {status:"HYPOTHESIS",stage:node.stop} as const;
    const value=signals[node.measure];
    if(value===undefined)return {status:"MISSING_EVIDENCE",stage:node.measure} as const;
    node=value ? node.present : node.absent;
  }
  return {status:"CONFLICT"} as const;
}

export function acquireControlProgram() {
  const rows= hypotheses.map(label=>{
    // Public calibration fixture: apply an activation step through a series of
    // three stages. Record the measured response when fault injection interrupts one.
    let signal=true;
    const values={} as Record<Stage,boolean>;
    for(const stage of stages) { if(stage===label)signal=false;values[stage]=signal; }
    return {label,values};
  });
  const program=investigate(rows,stages);
  // Independent numerical oracle: a driven stage has nonzero gain. Exercise
  // different gains, units and interruption positions without reusing the training loop.
  for(const gain of [0.4,2.75,9]) for(const label of hypotheses) {
    const drive=label==="drive"?0:12;
    const motion=label==="response"?0:drive*gain;
    const sensed=label==="feedback"?0:motion/(gain*4);
    const observed={drive:drive>0,response:motion>0,feedback:sensed>0};
    const result=followControlProgram(program,observed);
    if(result.status!=="HYPOTHESIS" || result.stage!==label)throw Error("Independent control verification failed");
  }
  if(followControlProgram(program,{drive:false,response:true}).status!=="CONFLICT" ||
     followControlProgram(program,{}).status!=="MISSING_EVIDENCE")throw Error("Negative control failed");
  return program;
}

export function controlInvestigationInput(turns:readonly string[]) {
  const text=turns.join(" ");
  // Require the stated architecture and test. A vehicle symptom alone cannot
  // establish an active-high direct single-path actuator or its evidence roles.
  if(/\b(?:not commanded|no activation command|command (?:is |was )?(?:off|inactive)|not (?:during )?the same|different (?:tests?|operating points?)|suppose|hypothetically|instead of|rather than|correction|previously|yesterday)\b/i.test(text))return;
  if(text.length>1500 || !/\b(?:active[- ]high|non[- ]inverting)\b/i.test(text) || !/\bsingle[- ]path\b/i.test(text) || !/\b(?:same test|same operating point|same activation)\b/i.test(text) ||
     !/\b(?:command(?:ed)? (?:is |was )?(?:on|active)|activation command (?:is |was )?present)\b/i.test(text) ||
     /\b(?:intermittent|inverted|latched|parallel|multiple actuators|shared control|PWM|active.low|may|might|hypothetical|not sure)\b/i.test(text) ||
     !/\b(?:what|which|where|how)\b[^?]{0,100}\?/i.test(text))return;
  const signals:Signals={};
  const terms:Record<Stage,string>={drive:"(?:measured drive|drive at the actuator)",response:"(?:independently measured response|independently observed response)",feedback:"(?:reported feedback|feedback signal)"};
  for(const stage of stages){
    const re=new RegExp("\\b"+terms[stage]+" (?:is |was )?(present|absent|unchanged|changed|unknown|unmeasured)\\b","ig");
    const matches=[...text.matchAll(re)];
    if(matches.length>1)return;
    const value=matches[0]?.[1].toLowerCase();
    if(value && !["unknown","unmeasured"].includes(value))signals[stage]=["present","changed"].includes(value);
  }
  return Object.keys(signals).length ? signals : undefined;
}

export function presentControlResult(result:ReturnType<typeof followControlProgram>) {
  const description={drive:"delivered drive at the actuator",response:"independent physical response",feedback:"reported feedback"};
  if(result.status==="CONFLICT")return {title:"The signals conflict with the stated single path",detail:"Confirm the architecture, timing and reference points before interpreting the response."};
  if(result.status==="MISSING_EVIDENCE")return {title:"Verify the "+description[result.stage],
    detail:"Have the technician obtain the "+description[result.stage]+" independently during the same activation. Use the fitted system’s procedure before attributing the discrepancy."};
  if(result.stage==="none")return {title:"The observations are consistent with a responding path",detail:"The supplied evidence cannot isolate an interruption in this activation. An intermittent issue or a fault outside this single path remains possible."};
  return {title:"Localize the discrepancy at the "+description[result.stage],
    detail:"Under the stated single-path assumption, the first unsupported stage is the "+description[result.stage]+". Confirm its input and output under the same conditions before attributing a component fault. This comparison cannot establish a repair."};
}
