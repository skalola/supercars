import assert from "node:assert/strict";
import test from "node:test";
import {compareEvidence, type Statistic} from "../modules/mechanic-intelligence/domain/physics/evidence-compatibility";
import type {EvidenceRole} from "../modules/mechanic-intelligence/domain/physics/problem";

test("an actual peak requires applicable measured evidence across generated contexts",()=>{
  const roles:EvidenceRole[]=["MEASUREMENT","RATING","OPERATING_LIMIT","NOMINAL","SPECIFICATION"];
  const statistics:Statistic[]=["MAX","MIN","MEAN","INTERVAL"];
  for(const dimension of ["pressure","voltage","current","force"]) for(const role of roles)
    for(const statistic of statistics) for(const component of ["left","right"])
      for(const window of ["first","second"]) for(const superseded of [true,false]) {
        const required={dimension,statistic:"MAX" as const,component:"left",window:"second"};
        const candidate={dimension,statistic,role,component,window,superseded};
        const expected=role==="MEASUREMENT" && statistic==="MAX" && component==="left" && window==="second" && !superseded;
        assert.equal(compareEvidence(required,candidate).outcome==="SATISFIES",expected);
      }
});

test("missing or restricted evidence cannot authorize a result",()=>{
  const need={dimension:"voltage",statistic:"INSTANT" as const};
  const observation={...need,role:"MEASUREMENT" as const};
  assert.equal(compareEvidence(need).outcome,"MISSING");
  assert.equal(compareEvidence(need,{...observation,permitted:false}).outcome,"INCOMPATIBLE");
  assert.equal(compareEvidence(need,{...observation,conflict:true}).outcome,"CONTRADICTORY");
  assert.equal(compareEvidence(need,{...observation,boundOnly:true}).outcome,"BOUND_ONLY");
  assert.equal(compareEvidence({...need,location:"feed"},observation).outcome,"AMBIGUOUS");
  assert.equal(compareEvidence(need,{...observation,role:"ESTIMATE"}).outcome,"CONDITIONAL");
});
