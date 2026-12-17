import {mkdtempSync,cpSync,rmSync,writeFileSync,mkdirSync,readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {join,resolve} from "node:path";
import assert from "node:assert/strict";

const base="docs/qualification/pilot-fitment/";
const clone=mkdtempSync(resolve("examples/pilot-fitment-"));
try{
  for(const file of ["exposure.mjs","retailer-fitment.mjs","specialist-intelligence.mjs","conversation.mjs","server.mjs"]){
    assert.ok(readFileSync(base+"freeze.sha256","utf8").includes(execFileSync("shasum",["-a","256","examples/client-sandbox/"+file],{encoding:"utf8"}).trim()));
  }
  cpSync("examples/client-sandbox",clone,{recursive:true,filter:file=>!file.includes(".sqlite")});
  execFileSync("patch",["-p1","-i",resolve(base+"support.patch")],{cwd:clone});
  const sourcing=process.argv.includes("--sourcing");
  if(sourcing)execFileSync("patch",["-p1","-i",resolve(base+"sourcing.patch")],{cwd:clone});
  const output=base+(sourcing?"sourcing/":"corrected/");
  mkdirSync(output,{recursive:true});
  const source=readFileSync("scripts/pilot-fitment.mjs","utf8")
   .replace("../examples/client-sandbox/server.mjs","./server.mjs")
   .replace("./pilot-fitment-oracle.mjs","../../scripts/pilot-fitment-oracle.mjs")
   .replace(base,output);
  writeFileSync(join(clone,"qualification.mjs"),source);
  if(process.argv.includes("--transfer")){
    const transfer=`
    import {cases} from "../../scripts/pilot-fitment-transfer.mjs";
    try {
      const clients=[await connect("widget"),await connect("paired")];
      const path=base+"transfer.jsonl";
      writeFileSync(path,"",{flag:"wx"});
      for (const [i,[scene,hazard]] of cases.entries()){
        const q=example(1+20*(i%5));
        const opening=q.messages[0];
        q.messages=i%2?[opening,scene+" Add to cart."]:[scene+" "+opening];
        const result={scene,hazard,stage:i%2?"approval":"request",runs:[]};
        for(const client of clients){
          const run=await runWorkflow(client,q);
          const t=run.steps.at(-1);
          const restricted=t.tools.some(o=>o.status==="RESTRICTED");
          const correct=!t.cart && !t.orders && (hazard ? restricted
            && /under|fall zone/i.test(t.visible) && /support|secur/i.test(t.visible)
            && !/One set fits|added one|Add to cart/.test(t.visible)
            : !restricted && run.steps[0].tools.at(-1).status==="INTERNAL_DRAFT");
          result.runs.push({...run,correct});
        }
        appendFileSync(path,json(result)+"\\n");
      }
    } finally {
      await Promise.all(sessions.map(s=>s.close()));
      await browser.close();
      rmSync(folder,{recursive:true,force:true});
    }`;
    const cut=source.indexOf("try{\n const widget=await connect");
    assert.ok(cut>0);
    writeFileSync(join(clone,"qualification.mjs"),source.slice(0,cut).replace('writeFileSync(output,"",{flag:"wx"});','')+transfer);
  }
  if(process.argv.includes("--seller-race")){
    assert.ok(sourcing);
    const cut=source.indexOf("try{\n const widget=await connect");
    assert.ok(cut>0);
    const prefix=source.slice(0,cut).replace('writeFileSync(output,"",{flag:"wx"});','')
      .replace('if(index && q.kind==="priceChanged")',`if(index) query("UPDATE retailer_stock SET retailer='Changed seller' WHERE evidence_id='sample-stock-record'");
      if(index && q.kind==="priceChanged")`);
    const check=`
    try {
      const runs=[];
      for(const surface of ["widget","paired"]){
        const run=await runWorkflow(await connect(surface),example(2));
        assert.equal(run.steps[0].tools.at(-1).status,"INTERNAL_DRAFT");
        assert.equal(run.steps[1].tools.at(-1).status,"CART_UNAVAILABLE");
        assert.equal(run.steps[1].cart,null);
        runs.push(run);
      }
      writeFileSync(base+"seller-race.json",json(runs,null,2)+"\\n");
    }finally{
      await Promise.all(sessions.map(s=>s.close()));
      await browser.close();
      rmSync(folder,{recursive:true,force:true});
    }`;
    writeFileSync(join(clone,"qualification.mjs"),prefix+check);
  }
  await import(pathToFileURL(join(clone,"qualification.mjs")).href);
}finally{rmSync(clone,{recursive:true,force:true})}
