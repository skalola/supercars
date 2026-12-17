// Isolated public bench exercise. No production source, field outcome or private inquiry is used.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {getE2eEnvironment} from "../../tests/e2e/environment";
async function main(){
  Object.assign(process.env,getE2eEnvironment().env);
  const {prisma}=await import("../../lib/prisma");
  const {revokeGraphSource}=await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const {registerControlExperiment,publishControlExperiment,investigateWithPublishedControl}=await import("../../modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication");
  const code="public-control-bench-"+randomUUID(),sources:string[]=[];
  const receipts:{stage:string;audience:string;revision:number|null;result?:unknown}[]=[];
  const observe=async(stage:string,revision:number|null)=>{
    for(const audience of ["OWNER","SHOP"] as const){
      const measurements={drive:true,response:false,feedback:false};
      const result=await investigateWithPublishedControl(measurements,audience);
      assert.equal(result?.revision??null,revision);
      if(result)assert.deepEqual(result.result,{status:"HYPOTHESIS",stage:"response"});
      receipts.push({stage,audience,revision,result:result?.result});
    }
    const [panel,workspace,prefix]=process.argv.slice(2);
    if(panel && workspace && prefix && ["published","withdrawn","rollback"].includes(stage))
      execFileSync(process.execPath,["--conditions=react-server","--import","tsx","scripts/mechanic-transfer/capture-application-form.ts",panel,workspace,prefix+"-"+stage+".jsonl","--development"],{stdio:["ignore","ignore","inherit"]});
  };
  try{
    await observe("before",null);
    for(const revision of [1,2]){
      const source=await registerControlExperiment(code,revision);sources.push(source.id);
      await publishControlExperiment(source.id);await observe(revision===1?"published":"revised",revision);
    }
    await revokeGraphSource(sources[1]);await observe("withdrawn",null);
    await publishControlExperiment(sources[0],"ROLLBACK");await observe("rollback",1);
    console.log(JSON.stringify(receipts));
  }finally{
    await prisma.mechanicKnowledgeSource.updateMany({where:{id:{in:sources},sourceType:"GRAPH_SOURCE"},data:{active:false}});
    await prisma.$disconnect();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
