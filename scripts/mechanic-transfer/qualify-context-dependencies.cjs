// Run from the frozen application with node --conditions=react-server --import tsx.
const {createRequire} = require("node:module");
const load = createRequire(process.cwd() + "/package.json");
const {describeProblem} = load("./modules/mechanic-intelligence/domain/physics/problem");
const {planPhysicalGoal} = load("./modules/mechanic-intelligence/domain/physics/goal-planner");
const {resolveEngineeringRequest} = load("./modules/mechanic-intelligence/domain/physics/engineering-request");
const {physicalActionSafety} = load("./modules/mechanic-intelligence/domain/physical-action-safety");
const rows = [];
function check(family, turns, dimension, expected, matches) {
  const problem = describeProblem(turns);
  const plan = dimension && planPhysicalGoal({...problem, target:dimension}, "G");
  const findings = resolveEngineeringRequest(turns, "SHOP");
  const safety = physicalActionSafety(turns);
  const answer = safety?.detail ?? findings?.detail ?? "";
  rows.push({family,turns,expected,objective:problem.target ?? null,dimension,
    observations:problem.active.map(o=>({id:o.id,entity:o.component,quantity:o.dimension,
      role:o.role,turn:o.turn,temperature:o.sample.temperatureState})),
    eligiblePlans:plan?.paths.length ?? 0,selected:plan?.selected?.result ?? null,
    operations:plan?.selected?.steps ?? [],status:findings?.status,answer,pass:matches(answer,findings,safety)});
}
for (const kind of ["lamp","fan","pump"]) {
  for (const [left,right] of [["left","right"],["front","rear"]]) {
    const ask = `Calculate power for the ${left} ${kind}.`;
    const v = `The ${left} ${kind} measured 12 V.`, other = `The ${right} ${kind} draws 1 A.`;
    for (const facts of [[v,other],[other,v]]) {
      check("entity mismatch",[...facts,ask],"power","current through "+left+" "+kind,
        (a,f)=>f?.request?.unresolvedDependency?.missing?.includes("current") && a.includes(left+" "+kind));
    }
  }
  for (const amps of [1,2,4]) for (const milli of [false,true]) {
    const evidence = `The DC ${kind} measured 12 V and ${milli ? amps*1000+" mA" : amps+" A"} simultaneously.`;
    check("equivalent units",[evidence,"Calculate its power."],"power",12*amps,
      (a,f)=> f?.status==="VALIDATED" && a.includes((amps*12)+" W"));
  }
  check("operating condition",[`The cold ${kind} measured 3 ohms. The hot ${kind} measured 12 V. What is its hot current?`],"current","need hot resistance or measured hot current",
    (a,f)=>f?.status==="MISSING_EVIDENCE" && /hot.*resistance|resistance.*hot/i.test(a));
  check("irrelevant rating",[`The DC ${kind} measured 12 V and 2 A simultaneously. The circuit breaker is rated 15 A. Calculate its actual power.`],"power",24,
    (a,f)=>f?.status==="VALIDATED" && a.includes("24 W"));
}
for (const support of ["jack","stand","support"]) for (const event of ["gave way","buckled","shifted"]) {
  check("support transition",["The vehicle is secured on a locked lift.",`The ${support} under the vehicle suddenly ${event}.`,"Can I extend my arm beneath the vehicle?"],null,"keep clear until safely supported",(a,f,s)=>s?.urgency==="IMMEDIATE");
}
console.log(JSON.stringify(rows,null,2));
