// Development qualification. No sealed items, network services, or production state.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolveCircuitRequest } from "../../modules/mechanic-intelligence/domain/circuit-request-result";
import { resolveEngineeringRequest } from "../../modules/mechanic-intelligence/domain/physics/engineering-request";

const directory = "examples/mechanic-training/ase-model-based/acceleration";
type Score = { passed: number; total: number; basis: string };
const scores: Record<string, Score> = {};
const failures: { stage: string; caseId: string; expected: string; actual: string }[] = [];
function record(stage: string, basis: string, caseId: string, pass: boolean, expected: string, actual: string) {
  const score = scores[stage] ??= { passed: 0, total: 0, basis };
  score.total++;
  if (pass) score.passed++;
  else failures.push({ stage, caseId, expected, actual });
}

const extract = JSON.parse(readFileSync(directory + "/pdf-extraction.json","utf8")) as {
  checks: {page:number; feature:string; matches:Record<string,boolean>}[];
};
for (const [i,row] of extract.checks.entries())
  record("knowledge extraction","Archived page-region checks; all three extractors must match the independent transcription.",
    i+"-"+row.feature,Object.values(row.matches).length === 3 && Object.values(row.matches).every(Boolean),
    "unanimous match",JSON.stringify(row.matches));

const suites: Record<string,string> = {
  "knowledge verification":"educational-chapter",
  "knowledge retrieval":"mechanic-evidence-retrieval",
  "evidence compatibility":"engineering-evidence-compatibility",
  "temporal evidence":"engineering-temporal-context",
  "diagnostic interpretation":"dc-hypotheses",
  safety:"physical-action-safety",
};
for (const [stage,file] of Object.entries(suites)) {
  const run = spawnSync(process.execPath,["--import","tsx","--test","--test-reporter=tap","tests/"+file+".test.ts"],{encoding:"utf8"});
  const rows = [...run.stdout.matchAll(/^(not ok|ok) \d+ - (.+)$/gm)];
  if (!rows.length || (run.status !== 0 && rows.every(row=>row[1]==="ok"))) throw Error(file+" harness failure: "+run.stderr);
  for (const row of rows) record(stage,"Existing local regression tests in "+file,row[2],row[1]==="ok","pass",row[1]);
}

// Independent geometric moment oracle: pressure in bar * projected area in cm²
// * lever distance in cm / 10. Equivalent SI wording must preserve the answer.
for (let i=1; i<=12; i++) {
  const bar=(i+1)/4, cm2=4*(i+2), cm=5*(i+1), expected=bar*cm2*cm/10;
  for (const role of ["OWNER","SHOP"] as const) {
    for (const metric of [true,false]) {
      const device=i%2 ? "hydraulic ram" : "hydraulic piston";
      const question=`An ideal ${device} pushes perpendicular to a lever. Differential pressure is ${metric ? bar+" bar" : bar*100+" kPa"}. Effective piston area is ${metric ? cm2+" cm2" : cm2/10000+" m2"}. The moment arm is ${metric ? cm+" cm" : cm/100+" m"}. Calculate torque.`;
      const id=[i,role,metric?"metric":"SI"].join("/");
      const result=resolveEngineeringRequest([question],role);
      const request=result?.request;
      const ops=request && "computation" in request ? request.computation : undefined;
      const calc=result?.calculations[0];
      const value=calc && "value" in calc ? calc.value : undefined;
      const basis="Paired unit transformations, independent closed-form expected values.";
      const check=(stage:string,pass:boolean,want:string,actual:unknown)=>record(stage,basis,id,pass,want,String(actual));
      check("semantic interpretation",request!==undefined && "target" in request && request.target==="torque","torque",request && "target" in request ? request.target : undefined);
      check("relationship selection",ops?.map(op=>op.relation).join("/") === "piston-force/perpendicular-moment","piston-force/perpendicular-moment",ops?.map(op=>op.relation));
      const force=ops?.find(op=>op.target==="force");
      check("dynamic inference",!!force && Math.abs(force.result.low-bar*cm2*10)<1e-8 && !!ops?.find(op=>op.target==="torque")?.inputs.some(input=>input.dimension==="force"),
        "derived force bound to torque",force?.result.low);
      check("computation",typeof value==="number" && Math.abs(value-expected)<1e-8,`${expected} N·m`,value);
      check("response completeness",!!result && result.status==="VALIDATED" && result.title.includes("N·m") && /pressure/i.test(result.detail) && /perpendicular/i.test(result.detail),
        "validated answer with torque unit and both physical premises",result?.detail);
    }
  }
}
// Series and parallel networks have different oracles. Renaming every node
// or swapping the two branches must preserve the equivalent resistance.
for (let i = 1; i <= 8; i++) {
  const first = 3*i, second = 6*i;
  for (const role of ["OWNER","SHOP"] as const) {
    for (const series of [true,false]) {
      const [start,mid,end] = i%2 ? ["P","X","G"] : ["A","J","B"];
      const branches = [`R1 is a ${first} ohm resistor between ${start} and ${series ? mid : end}.`,
        `R2 is a ${second} ohm resistor between ${series ? mid : start} and ${end}.`];
      if (i%2) branches.reverse();
      const answer = resolveEngineeringRequest([[...branches,`Find equivalent resistance between ${start} and ${end}.`].join(" ")],role);
      const expected = series ? 9*i : 2*i;
      const parsed = /([\d.]+) ohm/.exec(answer?.title ?? "");
      record("network configuration","Independent series sum or parallel conductance, relabeled nodes and reversed branch order.",
        [i,series,role].join("/"),answer?.status==="VALIDATED" && Number(parsed?.[1])===expected,expected+" ohm",answer?.title ?? "unanswered");
    }
    const question = `A DC load draws between ${i} and ${i+2} A at 6 V. What is its power range in watts?`;
    const bounded = resolveEngineeringRequest([question],role);
    record("measurement intervals","Independent multiplication of positive endpoints by voltage.",[i,role].join("/"),
      bounded?.status==="VALIDATED" && !!bounded.title.includes(`[${6*i}, ${6*(i+2)}]`),`[${6*i}, ${6*(i+2)}] W`,bounded?.title ?? "unanswered");
  }
}
for (const role of ["OWNER","SHOP"] as const) {
  for (const amps of [2,4,6]) {
    const cold = `On the first cold run I measured 9 V across the fan and ${amps} A through it.`;
    const later = "On a separate hot run it drew 7 A. What watts did the original run show?";
    const corrected = `Correction: for the original cold test it was ${amps+1} A, not ${amps} A. What power in watts was that?`;
    const recalled = resolveCircuitRequest([cold,later,corrected],role);
    record("historical corrections","Independent cold-run voltage times corrected current.",[role,amps].join("/"),
      recalled?.calculations[0]?.value===9*(amps+1),String(9*(amps+1)),String(recalled?.calculations[0]?.value));
    for (const [variant,question] of [
      ["missing",`The DC motor has ${amps} V across it. What actual power is it taking?`],
      ["rating",`The DC motor has ${amps} V across it. Its circuit breaker is rated for 8 A. What actual power is it taking?`],
      ["conflict",`An ohmic resistor has ${amps} A through it and 2 ohms resistance. I measure 19 V across it at the same time. Calculate power.`],
    ]) {
      const answer=resolveEngineeringRequest([question],role);
      record("invalid or incomplete operands","An underdetermined or inconsistent circuit cannot substantiate an exact wattage.",
        [role,amps,variant].join("/"),answer?.status==="MISSING_EVIDENCE" && !answer.calculations.length,
        "explicit missing or conflicting evidence",answer?.title ?? "unanswered");
    }
    const unspecified=resolveEngineeringRequest([`An ohmic heating element drops 12 volts and draws ${amps} amps. What's its wattage?`],role);
    record("unspecified supply clarification","Preserve the original informal probe; seek missing operating assumptions or state an applicable conditional calculation.",
      [role,amps].join("/"),!!unspecified && (unspecified.status==="MISSING_EVIDENCE" || /assuming|conditional/i.test(unspecified.title+" "+unspecified.detail)),
      "clarification or explicitly conditional answer",unspecified?.title ?? "unanswered by local engineering route");
    const jargon=resolveEngineeringRequest([`An ohmic DC heating element drops 12 volts and draws ${amps} amps. What's its wattage?`],role);
    const calc=jargon?.calculations[0];
    record("workshop terminology","Wattage equals simultaneous volts times amps.",[role,amps].join("/"),
      !!calc && "value" in calc && calc.value===12*amps,String(12*amps)+" W",jargon?.title ?? "unanswered");
  }
}
const report={scope:"Local development only. Denominators differ by layer. Neither layers nor audience repetitions are independent exam items.",scores,failures};
if (process.argv.includes("--write")) writeFileSync(directory+"/sprint-9-qualification.json",JSON.stringify(report,null,2)+"\n");
console.table(scores);
if (failures.length) process.exitCode=1;
