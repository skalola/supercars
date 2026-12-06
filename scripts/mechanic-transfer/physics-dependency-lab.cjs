// Run with "node --import tsx" and an isolated npm installation root as the argument.
// No examined dependency other than the application's existing Math.js is resolved from the application.
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");
const { performance } = require("node:perf_hooks");
const directory = path.resolve(process.argv[2]);
const local = createRequire(path.join(directory, "package.json"));
const kind = process.argv[3];
const seed = 823036;
const round = value => Number(value.toFixed(3));

function exactBinary(value) {
  const raw = new DataView(new ArrayBuffer(8));
  raw.setFloat64(0, value);
  const bits = raw.getBigUint64(0);
  const power = Number((bits >> 52n) & 2047n);
  assert.ok(power > 0 && power < 2047);
  const magnitude = (1n << 52n) + (bits & ((1n << 52n) - 1n));
  const exponent = power - 1023 - 52;
  const sign = bits >> 63n ? -1n : 1n;
  return [sign * magnitude * (exponent > 0 ? 2n ** BigInt(exponent) : 1n),
    exponent < 0 ? 2n ** BigInt(-exponent) : 1n];
}
function compareFraction(value, numerator, denominator) {
  const [n, d] = exactBinary(value);
  return n * BigInt(denominator) - d * BigInt(numerator);
}

async function observe(name) {
  if (name === "Math.js") {
    const m = require("mathjs");
    return () => {
      assert.equal(m.unit(0.8, "bar").toNumber("kPa"), 80);
      assert.throws(() => m.unit(1, "V").toNumber("A"));
      const expression = m.parse("V * I");
      assert.equal(expression.type, "OperatorNode");
      assert.equal(expression.compile().evaluate({V:12,I:2}), 24);
      assert.equal(m.simplify("x * 1 + 0").toString(), "x");
      const system = [[2, -1], [-1, 2]];
      const solution = m.lusolve(system, [[3],[0]]);
      assert.deepEqual(solution, [[2],[1]]);
      assert.deepEqual(m.multiply(system, solution), [[3],[0]]);
      const roots = m.polynomialRoot(-9,0,1);
      const physicallyEligible = roots.filter(x => x > 0 && x*x === 9);
      assert.deepEqual(physicallyEligible,[3]);
      assert.equal(m.add(m.bignumber("0.1"),m.bignumber("0.2")).toString(), "0.3");
      return {unitConversion:true,dimensionalRejection:true,expressionTree:true,simplification:true,
        linearSystem:solution,substitution:true,positiveDomainRoot:physicallyEligible,decimalAddition:"0.3"};
    };
  }
  if (name === "interval-arithmetic") {
    const Interval = local(name).default;
    return () => {
      const third = Interval.div(Interval(1), Interval(3));
      assert.ok(compareFraction(third.lo,1,3) <= 0 && compareFraction(third.hi,1,3) >= 0);
      assert.ok(compareFraction(1/3,1,3) < 0);
      const tolerance = Interval.mul(Interval(11,13),Interval(1.5,2.5));
      assert.ok(tolerance.lo <= 16.5 && tolerance.hi >= 32.5);
      const shared = Interval(2,4);
      const selfDifference = Interval.sub(shared,shared);
      assert.ok(selfDifference.lo < -1 && selfDifference.hi > 1);
      const singular = Interval.div(Interval(1),Interval(-1,1));
      assert.equal(singular.lo,-Infinity); assert.equal(singular.hi,Infinity);
      return {third:[third.lo,third.hi],pointThirdBelowExact:true,uncertainProduct:[tolerance.lo,tolerance.hi],
        repeatedOperandDifference:[selfDifference.lo,selfDifference.hi],divisorCrossesZero:"unbounded hull"};
    };
  }
  if (name === "fast-check") {
    const fc = local(name);
    return () => {
      const calculate = require("../../modules/mechanic-intelligence/domain/engineering-tools.ts").calculateEngineering;
      const runs=300, limits=fc.integer({min:1,max:500}), config={numRuns:runs,seed};
      const cases={};
      const reading=(value,unit)=>({value,unit});
      for (const [label, property] of Object.entries({
        samePowerAfterScale:(v,i)=> calculate("power",[reading(v,"V"),reading(i,"A")]).value ===
          calculate("power",[reading(v*1000,"mV"),reading(i*1000,"mA")]).value,
        independentPower:(v,i)=> calculate("power",[reading(v,"V"),reading(i,"A")]).value === v*i,
        wrongQuantity:(v,i)=> !calculate("power",[reading(v,"V"),reading(i,"A")],"N").ok,
        invalidDimension:(v,i)=> !calculate("power",[reading(v,"kPa"),reading(i,"A")]).ok,
        seriesPermutation:(a,b)=>calculate("series",[reading(a,"ohm"),reading(b,"ohm")]).value ===
          calculate("series",[reading(b,"ohm"),reading(a,"ohm")]).value,
        positiveSeries:(a,b)=>calculate("series",[reading(a,"ohm"),reading(b,"ohm")]).value===a+b,
        positiveParallel:(a,b)=>{const r=calculate("parallel",[reading(a,"ohm"),reading(b,"ohm")]).value;
          return r<=Math.min(a,b) && Math.abs(r-a*b/(a+b))<1e-5;},
      })) {
        fc.assert(fc.property(limits,limits,property),config);
        cases[label]=runs;
      }
      const {bounds, intervalOperation, compareBounds}=require("../../modules/mechanic-intelligence/domain/physics/interval.ts");
      const {solveDCNetwork}=require("../../modules/mechanic-intelligence/domain/physics/dc-network.ts");
      const Interval=local("interval-arithmetic").default;
      fc.assert(fc.property(limits,limits,(n,d)=>{
        const division=intervalOperation("divide",bounds(n),bounds(d));
        const external=Interval.div(Interval(n),Interval(d));
        return division && [ [division.low,division.high],[external.lo,external.hi] ].every(([lo,hi])=>
          compareFraction(lo,n,d)<=0 && compareFraction(hi,n,d)>=0);
      }),config);
      cases.twoIndependentDivisionEnclosures=runs;
      assert.equal(compareBounds(bounds(0,3,false,true),bounds(0,3,false,true)),"WITHIN");
      assert.equal(compareBounds(bounds(3),bounds(0,3,false,true)),"OUTSIDE");
      assert.deepEqual(intervalOperation("subtract",bounds(2,4),bounds(2,4),true),bounds(0));
      assert.equal(intervalOperation("divide",bounds(1),bounds(-1,1)),undefined);
      fc.assert(fc.property(limits,limits,limits,fc.string({minLength:2,maxLength:6}),(a,b,c,label)=>{
        const edge=(id,from,to,ohms)=>({id,from,to,ohms,source:"synthetic reading"});
        const make=(n1,n2,n3)=>[edge("p",n1,n2,a),edge("q",n2,n3,b),edge("r",n2,n3,c)];
        const left=solveDCNetwork({branches:make("s","t","u"),positive:"s",reference:"u"});
        const right=solveDCNetwork({branches:make(label+"1",label+"2",label+"3").reverse(),positive:label+"1",reference:label+"3"});
        const expected=a+b*c/(b+c);
        return left.ok && right.ok && Math.abs(left.ohms-expected)<1e-7 && Math.abs(right.ohms-expected)<1e-7;
      }),config);
      cases.renamedReorderedMixedNetworks=runs;
      // Deliberate wrong law measures reproducible shrinking rather than application reliability.
      const mutation=fc.check(fc.property(limits,limits,(a,b)=>a*b===a+b),config);
      assert.ok(mutation.failed);
      return {seed,properties:cases,deliberateFailedInvariant:{shrinks:mutation.numShrinks,minimalOperands:mutation.counterexample,path:mutation.counterexamplePath}};
    };
  }
  if (name === "z3-solver") {
    const z = local(name), api=await z.init();
    const ctx=new api.Context("bounded_physics");
    const {Real,Solver} = ctx;
    const v=Real.const("voltage"),i=Real.const("current"),w=Real.const("power");
    async function unique(constraints, target) {
      const solver = new Solver();
      solver.set("timeout",1000); solver.add(...constraints);
      const result=await solver.check();
      if(result!=="sat")return {status:result,detail:result==="unknown"?solver.reasonUnknown():undefined};
      const candidate=solver.model().eval(target,true);
      solver.add(target.neq(candidate));
      const other=await solver.check();
      return {status:other==="unsat"?"unique":other==="sat"?"underdetermined":"unknown",candidate:candidate.toString()};
    }
    return async () => {
      try {
        const constraints=[w.eq(v.mul(i)),v.eq(12),i.eq(3)];
        const supplied=await unique(constraints,w);assert.equal(supplied.status,"unique");
        const missing=await unique([w.eq(v.mul(i)),v.eq(12),i.gt(0)],w);assert.equal(missing.status,"underdetermined");
        const contradiction=await unique([...constraints,i.eq(5)],w);assert.equal(contradiction.status,"unsat");
        const unsafe=ctx.Bool.const("area_clear"), run=ctx.Bool.const("execute");
        const s=new Solver();s.add(ctx.Implies(run,unsafe),run,unsafe.not());assert.equal(await s.check(),"unsat");
        const incomplete=new Solver();incomplete.set("timeout",1000);
        incomplete.fromString("(declare-const a Real)(assert (= (^ 2.0 a) 3.0))");
        const symbolic=await incomplete.check();
        const timed=new Solver();timed.set("timeout",1);
        const places=Array.from({length:65},(_,j)=>ctx.Int.const("p"+j));
        timed.add(ctx.Distinct(...places),...places.flatMap(x=>[x.ge(0),x.lt(64)]));
        const bounded=await timed.check();
        return {satisfiableButIncomplete:missing,fullyBound:supplied,inconsistent:contradiction,
          forbiddenProcedure:"unsat",nonPolynomial:{outcome:symbolic,reason:symbolic==="unknown"?incomplete.reasonUnknown():null},
          constrainedBudget:{milliseconds:1,outcome:bounded,reason:bounded==="unknown"?timed.reasonUnknown():null}};
      } finally {await z.killThreads(api.em);}
    };
  }
  throw Error("Unknown experiment");
}

async function main() {
  if(kind) {
    const before=process.memoryUsage().rss, start=performance.now(), run=await observe(kind);
    const ready=performance.now(), afterInit=process.memoryUsage().rss;
    const results=await run();
    console.log(JSON.stringify({name:kind,initializationMs:round(ready-start),workMs:round(performance.now()-ready),
      initRssDeltaBytes:afterInit-before,peakProcessRssKiB:process.resourceUsage().maxRSS,results}));
    return;
  }
  const measurements=[];
  for (const pkg of ["Math.js","interval-arithmetic","fast-check","z3-solver"]) {
    const samples=[];
    for(let n=0;n<3;n++) {
      const run=spawnSync(process.execPath,["--import","tsx",__filename,directory,pkg],{encoding:"utf8",timeout:20000});
      assert.equal(run.status,0,run.stderr||String(run.error));
      samples.push(JSON.parse(run.stdout));
    }
    measurements.push({package:pkg,samples});
  }
  console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,measurements},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
