// Arithmetic only. Never evaluate model code or allow record keys as variables.
import { bignumber } from "mathjs";

const normalize = text=>text.replace(/[−﹣－‐‑‒–]/g,"-").replaceAll("×","*").replaceAll("÷","/")
  .replace(/(?<=\d)[, \u00a0\u2009\u202f](?=\d{3}(?!\d))/gu,"");
const number = /(?<![\w.])(?:\d+(?:\.\d+)?|\.\d+)(?!\w|\.\d)/g;
const rounded = (v,n=2)=>v.toDecimalPlaces(n,4);
function bounded(value) {
  if(!value.isFinite() || value.abs().gt("1e12")) throw Error("range");
  return value;
}

// Only bind standalone cardinal quantities from user evidence, not field names,
// identifiers, compound ordinals or prose from arbitrary records.
const cardinal="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
const quantity=new RegExp("\\b("+cardinal.join("|")+")\\b(?![- ]+(?:hundred|thousand|million|point|quarters?|thirds?|halves|half|"+cardinal.join("|")+")\\b)(?=\\s+(?:[$.\\d]|[a-z]))","gi");
const massUnit=/(?<=\d)\s*(kilograms?|kg|grams?|g|pounds?|lbs?)\b/gi;
function massUnits(s) {
  return new Set(Array.from(s.matchAll(massUnit),m=>/^k/i.test(m[1])?"kg":/^g/i.test(m[1])?"g":"lb"));
}
function context(source) {
  if(typeof source!=="string" || source.length>100000) throw Error("source");
  const inputs=new Set(), money=new Set(), minor=new Set();
  function bind(s,amount=false,cents=false) {
    if(s.length>30) return;
    const v=bignumber(s).abs();
    inputs.add(v.toString());
    if(amount) money.add(v.toString());
    if(cents && v.isInteger()) {
      minor.add(v.toString());
      bind(v.div(100).toFixed(2),true);
    }
  }
  function scan(data,key="",depth=0) {
    if(depth>16) throw Error("source depth");
    if(data && typeof data==="object"){
      for(const [k,v] of Object.entries(data)) scan(v,k,depth+1);
    } else if(typeof data==="string" || typeof data==="number"){
      const text=normalize(String(data)).replace(massUnit,match=>" ".repeat(match.length));
      const cents=/(?:minor|cents)$/i.test(key);
      for(const m of text.matchAll(number)){
        const before=text.slice(0,m.index), after=text.slice(m.index+m[0].length);
        // Identifiers and dates may be quoted, but aren't arithmetic operands.
        if(/[a-z]+-$/i.test(before)||/\d{4}-$|\d{4}-\d\d-$/.test(before)||/^-\d\d-\d\d/.test(after)) continue;
        bind(m[0],/USD$/.test(key)||/(?:USD|\$)\s*-?\s*$/i.test(before)||/^\s*(USD|dollars?)\b/i.test(after),
          cents||/^\s*(?:cents?|¢)/i.test(after));
      }
    }
  }
  let parsed;
  try { parsed=JSON.parse(source); } catch { parsed=source; }
  scan(parsed);
  const question=Array.isArray(parsed?.turns)?parsed.turns.join(" "):typeof parsed==="string"?parsed:"";
  for(const match of question.matchAll(quantity)) {
    if(/(?:-|\b(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|point|minus|negative)\s+)$/i.test(question.slice(0,match.index))) continue;
    bind(String(cardinal.indexOf(match[1].toLowerCase())));
  }
  return {inputs,money,minor,vars:new Map(),steps:[],question,facts:parsed?.facts,units:massUnits(question)};
}

const identifier=/^[A-Za-z][A-Za-z0-9_]{0,23}$/;
const literal=/^(?:\d+(?:\.\d+)?|\.\d+)$/;
function step(expression,ctx) {
  if(typeof expression!=="string" || expression.length>200) throw Error("expression");
  let equation=normalize(expression).replace(/(?<![\d.])\$\s*(?=\d)/g,"");
  const units=massUnits(equation);
  if(units.size){
    if(units.size!==1||ctx.units.size!==1||!ctx.units.has([...units][0])) throw Error("mass unit mismatch");
    equation=equation.replace(massUnit,"");
  }
  const arrow=equation.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*(?:->|→)\s*([+-]?\d+(?:\.\d{1,2})?)\s*$/);
  if(arrow){
    if(!ctx.money.has(bignumber(arrow[1]).abs().toString())) throw Error("unbound line");
    equation="round("+arrow[1]+")="+arrow[2];
  }
  const parts=equation.split("=").map(s=>s.trim());
  let name;
  if(parts.length>1 && identifier.test(parts[0]) && !ctx.vars.has(parts[0])){
    name=parts.shift();
    if(["abs","round"].includes(name)) throw Error("reserved");
  }
  if(parts.length>2) throw Error("equation");
  const [body,claim]=parts;
  const tokens=body.match(/[A-Za-z][\w]*|\d+(?:\.\d+)?|\.\d+|[-+*/(),]|\S/g)??[];
  if(!tokens.length||tokens.length>80) throw Error("syntax");
  let i=0;
  function operand(token) {
    if(ctx.vars.has(token)) {
      const item=ctx.vars.get(token);
      item.used=true;
      return item;
    }
    if(!literal.test(token)||token.length>24) throw Error("syntax");
    const value=bounded(bignumber(token));
    const key=value.toString();
    const prior=ctx.steps.findLast(item=>item.value.eq(value));
    if(prior) prior.used=true;
    if(!ctx.inputs.has(key)&&!prior&&!["0","1","60","100"].includes(key)) throw Error("unbound");
    return {value,currency:ctx.money.has(key)||prior?.currency,minor:ctx.minor.has(key)||prior?.minor};
  }
  function term(){
    const token=tokens[i++];
    if(token==="-"){
      const item=term();
      return {...item,value:item.value.negated()};
    }
    if(token==="("||token==="abs"||token==="round"){
      if(token!=="("&&tokens[i++]!=="(") throw Error("function");
      const item=sum();
      let precision=2;
      if(token==="round"&&tokens[i]===","){
        i++;
        if(!/^[0-4]$/.test(tokens[i])) throw Error("precision");
        precision=Number(tokens[i++]);
      }
      if(tokens[i++]!==")") throw Error("group");
      return {...item,value:token==="round"?rounded(item.value,precision):token==="abs"?item.value.abs():item.value};
    }
    return operand(token);
  }
  function product(){
    let a=term();
    while(["*","/"].includes(tokens[i])){
      const op=tokens[i++], b=term();
      const converted=op==="/" && a.minor && b.value.eq(100);
      a={value:bounded(op==="*"?a.value.times(b.value):a.value.div(b.value)),
        currency:converted||a.currency||b.currency,minor:!converted&&(a.minor||b.minor)};
    }
    return a;
  }
  function sum(){
    let a=product();
    while(["+","-"].includes(tokens[i])){
      const op=tokens[i++], b=product();
      if(a.minor && b.currency || b.minor && a.currency) throw Error("mixed money units");
      const left=a.currency?rounded(a.value):a.value, right=b.currency?rounded(b.value):b.value;
      a={value:bounded(op==="+"?left.plus(right):left.minus(right)),
        currency:a.currency||b.currency,minor:a.minor||b.minor};
    }
    return a;
  }
  const item={...sum(),used:false,ratio:body.includes("/") && !/\*\s*100\b|\b100\s*\*/.test(body)};
  if(i!==tokens.length) throw Error("syntax");
  if(claim!==undefined){
    if(!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(claim)||claim.length>25) throw Error("claim");
    const stated=bignumber(claim);
    if(!item.value.eq(stated) && !rounded(item.value,item.currency?2:4).eq(stated)) throw Error("incorrect equation");
    item.value=stated;
  }
  if(name) ctx.vars.set(name,item);
  ctx.steps.push(item);
  return item;
}

export function calculate(expression,source){
  return rounded(step(expression,context(source)).value,4).toString();
}

// A verified maintenance threshold may be intermediate evidence when the user
// asks for the interval itself. Independently recover the distance from the
// latest applicable service, rather than accepting a number copied at random.
function intervalEvidence(ctx,text) {
  const maintenance=ctx.facts?.maintenance;
  const due=ctx.facts?.mileageDue;
  const period=maintenance?.intervalMiles;
  const visits=maintenance?.serviceRecords;
  if(ctx.steps.length!==1||ctx.facts?.timing?.conflictingHistory!==false||
      !Number.isSafeInteger(due)||!Number.isSafeInteger(period)||period<=0||
      !Array.isArray(visits)||visits.length!==1||!Number.isSafeInteger(visits[0]?.mileage)||
      visits[0].mileage<0||due-visits[0].mileage!==period||!ctx.steps[0].value.eq(due)) return;
  if(!/\b(?:interval|between services|after (?:the )?(?:previous|prior|last)\b|since (?:the )?last service before)\b/i.test(ctx.question)
    ||/\b(?:remaining|left|overdue|from now|current|odometer|today|past due)\b/i.test(ctx.question)
    ||!/^(?:the (?:service )?interval is )?\d+\s*(?:mi|miles?)\.?$/i.test(text.trim())
    ||!bignumber(text.match(/\d+/)[0]).eq(period)) return;
  return {tool:"service_interval",value:String(period),threshold:due,lastMileage:visits[0].mileage};
}

// Verify an interval comparison by computing both elapsed distance and
// the equivalent due odometer. Neither the threshold nor the current
// reading may come from the model's proposed result.
function thresholdCheck(expr,ctx,text) {
  const comparison=normalize(expr).match(/^\s*(\d+)\s*-\s*(\d+)\s*(<=|>=|<|>|≤|≥)\s*(\d+)\s*$/);
  if(!comparison) return;
  const [,current,start,op,limit]=comparison;
  const {maintenance,timing}=ctx.facts??{};
  const question=normalize(ctx.question);
  const hypothetical=/\b(if|instead|suppose|assuming|hypothetical)\b/i.test(question);
  const recorded=maintenance?.serviceRecords;
  if(!/\b(?:service|interval|maintenance)\b/i.test(question) ||
      timing?.conflictingHistory!==false || !Number.isSafeInteger(maintenance?.mileage) ||
      !Number.isSafeInteger(maintenance.intervalMiles) || maintenance.intervalMiles<=0 ||
      current!==String(maintenance.mileage) || limit!==String(maintenance.intervalMiles) ||
      (hypothetical?!new RegExp("\\b"+start+"\\s*(?:mi|miles?)\\b","i").test(question):
        !(recorded?.length===1 && String(recorded[0].mileage)===start)))
    throw Error("unbound threshold");
  const elapsed=BigInt(current)-BigInt(start), interval=BigInt(limit);
  const due=BigInt(start)+interval;
  if(elapsed<0n || !({"<":elapsed<interval,">":elapsed>interval,"<=":elapsed<=interval,
      ">=":elapsed>=interval,"≤":elapsed<=interval,"≥":elapsed>=interval})[op])
    throw Error("false comparison");
  if(/\b(?:below|under|short of)\b/i.test(text) && elapsed>=interval ||
     /\b(?:above|overdue|past due)\b/i.test(text) && elapsed<=interval)
    throw Error("contradictory comparison");
  if(/\bexceed\b/i.test(question) && /^(?:yes|no)\b/i.test(text) &&
      /^yes\b/i.test(text)!==(elapsed>interval)) throw Error("wrong comparison answer");
  const value=bounded(bignumber(due.toString()));
  if(!value.eq(bignumber(start).plus(limit))) throw Error("threshold mismatch");
  for(const item of ctx.steps) if(item.value.eq(elapsed.toString())) item.used=true;
  ctx.steps.push({value,used:false});
  return {tool:"service_threshold",expr,value:value.toString(),elapsed:elapsed.toString(),hypothetical};
}

// Derive the numerator of a current fleet share from unique authorized
// vehicles. Counts of individual tiers alone cannot prove disjointness.
function fleetShare(ctx,expressions,text) {
  const {population}=ctx.facts??{};
  const question=ctx.question.toLowerCase();
  const tiers=new Set(question.match(/\b(?:red|orange|green)\b/g));
  if(!population || !tiers.size || !/\b(?:share|proportion|percentage|percent|fraction)\b|%/.test(question)) return;
  if(/\b(?:if|would|after|instead|before|with|without|under|over|above|below|between|versus|among|excluding|location|model|projected|showroom|trim|history|imported)\b/.test(question)) return;
  const negative=/\b(?:neither|not)\b/.test(question);
  if(tiers.size>1 && !/\b(?:or|nor|combined)\b/.test(question)) return;
  if(expressions.length!==1 || typeof expressions[0]!=="string") return;
  const ratio=normalize(expressions[0]).match(/^\s*(\d+)\s*\/\s*(\d+)\s*(?:\*\s*100\s*)?(?:=|$)/);
  if(!ratio) return;
  const {vehicles,metrics}=population;
  if(!Array.isArray(vehicles)||!vehicles.length||vehicles.length!==metrics?.count) throw Error("missing fleet scope");
  const known=new Set();
  const counts={red:0,orange:0,green:0};
  let selected=0;
  for(const row of vehicles){
    if(!row.unit||known.has(row.unit)||!Number.isSafeInteger(row.mileage)||row.mileage<0||
        !Number.isSafeInteger(row.service_at_miles)||row.service_at_miles<0) throw Error("conflicting fleet evidence");
    known.add(row.unit);
    const miles=row.service_at_miles-row.mileage;
    const tier=miles<=0?"red":miles<=1000?"orange":"green";
    if(row.tier!==tier) throw Error("conflicting fleet tier");
    counts[tier]++;
    if(tiers.has(tier)!==negative) selected++;
  }
  const total=known.size;
  if(Object.keys(counts).some(k=>counts[k]!==metrics.counts?.[k])) throw Error("conflicting fleet counts");
  if(BigInt(ratio[2])===0n || BigInt(ratio[1])*BigInt(total)!==BigInt(ratio[2])*BigInt(selected))
    throw Error("wrong fleet share");
  for(const m of text.matchAll(/\b(\d+)\s+of\s+(?:the\s+)?(\d+)\b/gi))
    if(Number(m[1])!==selected||Number(m[2])!==total) throw Error("wrong fleet count");
  ctx.inputs.add(String(selected));
  return {tool:"fleet_share",tiers:[...tiers],negative,selected,total};
}

// Recover only a complete list of explicitly denominated, independent
// line prices. Unit prices, quantity extensions and adjustments need a
// different operation. No quantities or terms may be inferred from a draft.
export function lineSubtotal(turns) {
  if(!Array.isArray(turns)||turns.length!==1||typeof turns[0]!=="string"||turns[0].length>600) return null;
  const text=turns[0].toLowerCase().replace(/\b(?:before tax|pre[- ]tax|excluding tax)\b/g," ");
  if(!/\b(?:line[s]?|line[- ]items?)\b/.test(text)||!/\b(?:sub[- ]?total|total|sum)\b/.test(text)) return null;
  if(/\bper\b(?!\s+line\b)|\b(?:line|price|amount)\s+(?:is|at)\s+\$[^?]+\b(?:per|each)\b/i.test(text)) return null;
  const tokens=text.match(/\$\s*(?:\d{1,3}(?:,\d{3})+|\d{1,8})(?:\.\d{1,6})?(?![\d.]\d|,\d|\d)|[a-z]+|[^\s]/g)??[];
  const prices=tokens.filter(t=>t.startsWith("$"));
  if(prices.length<2||prices.length>12) return null;
  const allowed=/^(?:a|an|the|and|of|for|what|is|are|these|this|at|to|as|using|with|from|we|have|given|give|me|find|compute|calculate|please|results?|separate|independent(?:ly)?|stated|values?|amounts?|prices?|charges?|line|lines|items?|quote|invoice|shop|demo|usd|costs?|evaluate|rounded|round|rounding|subtotal|total|sum|combined|add|per|cent[s]?|half|up|rule|plus|[.,:;?+])$/;
  if(tokens.some(t=>!t.startsWith("$")&&!allowed.test(t))) return null;
  let exact=0n,total=bignumber(0);
  for(const price of prices){
    const amount=price.replace(/[$,\s]/g,"");
    const [whole,fraction=""]=amount.split(".");
    if(whole.length>8) return null;
    exact+=BigInt(whole)*100n+BigInt(fraction.padEnd(2,"0").slice(0,2))+(fraction[2]>="5"?1n:0n);
    total=total.plus(rounded(bignumber(amount)));
  }
  return total.times(100).eq(exact.toString())?total.toNumber():null;
}

// Accept a displayed fraction simplification only when its numerator is
// exactly the sum already evaluated in the model's grouped expression.
function checkSimplification(expr,item,text,ctx) {
  const sum=normalize(expr).replace(/\s/g,"").match(/^\((\d+(?:\+\d+)+)\)\/(\d+)$/);
  if(!sum||item.currency||item.minor) return;
  const numerator=sum[1].split("+").reduce((a,x)=>a+BigInt(x),0n);
  const denominator=BigInt(sum[2]);
  const expanded=text.replace(/\s/g,"");
  const chain="("+sum[1]+")/"+sum[2]+"="+numerator+"/"+denominator+"="+rounded(item.value,4).toString();
  if(!/^\d/.test(expanded.split(chain)[1]??"") && expanded.includes(chain))
    ctx.inputs.add(String(numerator));
}

// A status assignment is a separate check on the preceding signed distance,
// never a new numeric variable or arbitrary text instruction.
function verifyTier(expr,ctx,text){
  const assignment=expr.trim().match(/^(?:state|tier|status)\s*=\s*(red|orange|green)$/i);
  if(!assignment) return;
  const prev=ctx.steps.at(-1);
  const inputs=prev?.distance;
  const question=normalize(ctx.question).toLowerCase();
  const rows=ctx.facts?.population?.vehicles;
  if(!inputs||!Array.isArray(rows)||!prev.value.isInteger()) throw Error("missing tier inputs");
  const matches=rows.filter(r=>[r.unit,r.location,r.location?.split(" ").at(-1)].some(s=>
    s && !/^(?:showroom|unit|vehicle)$/i.test(s) && (" "+question.replace(/[^a-z0-9-]+/g," ")+" ").includes(" "+s.toLowerCase()+" ")));
  if(matches.length!==1||matches[0].service_at_miles!==Number(inputs[1])||
     !new RegExp("\\b"+inputs[2]+"\\s*(?:mi|miles?)\\b","i").test(question)) throw Error("unbound tier inputs");
  const remaining=BigInt(inputs[1])-BigInt(inputs[2]);
  const expected=remaining<=0n?"red":remaining<=1000n?"orange":"green";
  const labels=text.toLowerCase().match(/\b(?:red|orange|green)\b/g);
  if(!prev.value.eq(remaining.toString())||assignment[1].toLowerCase()!==expected||
     !labels?.length||labels.some(t=>t!==expected)) throw Error("inconsistent tier");
  prev.verifiedDistance=true;
  return {tool:"fleet_tier",unit:matches[0].unit,tier:expected,remaining:Number(remaining)};
}

export function verifyMath({calculations,answer,source}={}) {
  const checks=[];
  try {
    if(!Array.isArray(calculations)||!calculations.length||calculations.length>8||typeof answer!=="string"||answer.length>2000) throw Error("shape");
    const ctx=context(source);
    const text=normalize(answer);
    const share=fleetShare(ctx,calculations,text);
    if(share) checks.push(share);
    for(const expr of calculations) {
      if(typeof expr!=="string"||expr.length>200) throw Error("expression");
      const tier=verifyTier(expr,ctx,text);
      if(tier){checks.push(tier);continue;}
      const comparison=thresholdCheck(expr,ctx,text);
      if(comparison){checks.push(comparison);continue;}
      const item=step(expr,ctx);
      item.distance=normalize(expr).replace(/\s/g,"").match(/^(?:remaining=)?(\d+)-(\d+)$/i);
      checkSimplification(expr,item,text,ctx);
      checks.push({tool:"arithmetic",expr,value:rounded(item.value,4).toString()});
    }
    const units=massUnits(text);
    if(ctx.units.size>1 || (ctx.units.size && (units.size!==1 || !ctx.units.has([...units][0])))) throw Error("mass unit mismatch");
    const interval=intervalEvidence(ctx,text);
    if(interval) checks.push(interval);
    const citedRates=new Set(Array.from(normalize(ctx.question).matchAll(/(?<![\w.])(\d+(?:\.\d+)?)\s*(?:%|percent\b)/gi),m=>bignumber(m[1]).toString()));
    const seen=new Set(interval?ctx.steps:[]);
    for(const m of text.replace(massUnit,match=>" ".repeat(match.length)).matchAll(number)){
      const before=text.slice(0,m.index),after=text.slice(m.index+m[0].length);
      const unitPrefix=before.match(/\b[A-Za-z]+-$/)?.[0];
      if(unitPrefix && Array.isArray(ctx.facts?.population?.vehicles) && ctx.facts.population.vehicles.some(r=>r.unit?.toUpperCase().startsWith(unitPrefix.toUpperCase()))){
        const id=(unitPrefix+m[0]).toUpperCase();
        if(!ctx.facts.population.vehicles.some(r=>r.unit?.toUpperCase()===id)) throw Error("unknown fleet unit");
        continue;
      }
      if(/[a-z]+-$/i.test(before)||/\d{4}-$|\d{4}-\d\d-$/.test(before)||/^-\d\d-\d\d/.test(after)) continue;
      const percent=/^\s*(?:%|percent\b)/i.test(after);
      const amount=/(?:USD|\$)\s*-?\s*$/i.test(before)||/^\s*(?:USD|dollars?)\b/i.test(after);
      const negative=/(?:^|[\s:(=$])-(?:\s*\$)?\s*$/.test(before);
      const v=bounded(bignumber(m[0]).times(negative?-1:1));
      let derived=false;
      for(const item of ctx.steps){
        const result=amount && item.minor?item.value.div(100):item.value;
        const display=percent&&item.ratio?rounded(result.times(100)):amount?rounded(result):rounded(result,4);
        const overdue=item.verifiedDistance&&display.isNegative()&&/^\s*(?:mi|miles?)\s+(?:past|overdue|beyond|over)\b/i.test(after);
        if((overdue?display.abs():display).eq(v)){
          seen.add(item);
          derived=true;
        }
      }
      if(!derived && (percent && !citedRates.has(v.toString()) || !ctx.inputs.has(v.abs().toString()) || (amount && ctx.minor.has(v.abs().toString())&&!ctx.money.has(v.abs().toString())))) throw Error("unverified answer number");
    }
    if(!seen.size||ctx.steps.some(item=>!item.used&&!seen.has(item)))throw Error("missing result");
    return {ok:true,checks};
  }catch(error){
    return {ok:false,checks,reason:error.message};
  }
}
