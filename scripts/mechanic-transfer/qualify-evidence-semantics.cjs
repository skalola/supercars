const load=require('node:module').createRequire(process.cwd()+'/package.json');
const {describeProblem}=load('./modules/mechanic-intelligence/domain/physics/problem');
const {planPhysicalGoal}=load('./modules/mechanic-intelligence/domain/physics/goal-planner');
const {compareEvidence}=load('./modules/mechanic-intelligence/domain/physics/evidence-compatibility');
const probes=[],ranking=[];
for (const [dim,u] of [['pressure','kPa'],['current','A'],['voltage','V'],['force','N']])
for (const [label,role] of [['The meter recorded a','MEASUREMENT'],['The permissible','OPERATING_LIMIT'],['The nominal','NOMINAL']])
for (const [name,statistic] of [['maximum','MAX'],['minimum','MIN'],['average','MEAN']]){
 const turn=label+' '+name+' of 12 '+u+'.';const q=describeProblem([turn]).active[0];
 const req={dimension:dim,statistic:'MAX'};
 const parsed=q&&{role:q.role,statistic:q.statistic,dimension:q.dimension};
 const structured=compareEvidence(req,{dimension:dim,role,statistic});
 const expected=role==='MEASUREMENT'&&statistic==='MAX';
 probes.push({turn,expectedRole:role,expectedStatistic:statistic,parsed,roleCorrect:parsed?.role===role,statisticCorrect:parsed?.statistic===statistic,structuredCorrect:(structured.outcome==='SATISFIES')===expected,combinedCorrect:parsed?((compareEvidence(req,parsed).outcome==='SATISFIES')===expected):false});
}
for (const volts of [8,12,16])for(const amps of [1,2,3]) {
 const p=describeProblem([`The DC resistive heater measured ${volts} V and ${amps} A together. Calculate its power.`]);
 const r=planPhysicalGoal(p,'G');const eligible=r.conflict||r.ambiguous||r.exhausted?[]:r.paths;
 const ord=[...eligible].sort((a,b)=>a.steps.length-b.steps.length);
 const score=x=>x.inputs.filter(i=>i.role==='MEASUREMENT').length/x.inputs.length+.1/x.steps.length;
 const weighted=[...eligible].sort((a,b)=>score(b)-score(a));
 ranking.push({volts,amps,eligible:eligible.length,changed:ord[0]!==weighted[0],objective:p.target,correct:r.selected?.result.low===volts*amps});
}
console.log(JSON.stringify({probes,ranking},null,2));
