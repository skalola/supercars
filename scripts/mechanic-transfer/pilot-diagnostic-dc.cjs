// node --import tsx scripts/mechanic-transfer/pilot-diagnostic-dc.cjs questions.jsonl <sha256> <new-output>
const fs=require("node:fs");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {investigateSeriesBench}=require("../../modules/mechanic-intelligence/domain/pilot-diagnostic-dc.ts");
const [path,hash,output]=process.argv.slice(2);
const input=fs.readFileSync(path);
assert.equal(createHash("sha256").update(input).digest("hex"),hash);
const results=input.toString().trim().split("\n").map(line=>{
  const {id,volts,branches,readings,available}=JSON.parse(line);
  const scope={configuration:String(id),event:"steady",reference:"source-return",revision:1};
  // Sponsor-defined synthetic series scope. Only branch identity and availability are supplied.
  // Resolution isn't specified for future records. Treat their predictions as idealized.
  const bench={scope,safety:"RECORD_REVIEW_ONLY",topology:"STEADY_SERIES_DC",sourceRecord:"supply",volts,branches,
    readings:readings.map((r,i)=>({...r,scope,record:"measurement-"+i,kind:"MEASURED_DROP_V"})),
    available:available.map(branch=>({branch,toleranceVolts:0}))};
  const start=performance.now();
  const result=investigateSeriesBench(bench);
  return {id,...result,ms:performance.now()-start};
});
fs.writeFileSync(output,results.map(r=>JSON.stringify(r)).join("\n")+"\n",{flag:"wx",mode:0o600});
console.log(results.map(r=>r.status));
