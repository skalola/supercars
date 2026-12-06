// Compare native replies with the optional calculation interface from the recovery ablation.
// Launch in a frozen application export. Only inquiries are supplied to the model.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {execFileSync} = require("node:child_process");
const {readFileSync,openSync,writeSync,fsyncSync,closeSync} = require("node:fs");
const {resolve} = require("node:path");
const load = require("node:module").createRequire(resolve("package.json"));
const get = path => load(resolve(path));
const [panelDir,outputPath] = process.argv.slice(2);
const env=get("tests/e2e/environment.ts").getE2eEnvironment();
Object.assign(process.env,env.env,{MECHANIC_KNOWLEDGE_GRAPH:"1"});
const {prisma}=get("lib/prisma.ts");
const {cognitivePassages}=get("modules/mechanic-intelligence/infrastructure/knowledge/retrieval.ts");
const {prepareCognitiveSelection,applyCognitiveSelection}=get("modules/mechanic-intelligence/domain/cognitive-investigation.ts");
const {presentEngineeringInquiry}=get("modules/mechanic-intelligence/domain/cognitive-guidance.ts");
const sha = b=>createHash("sha256").update(b).digest("hex");
const driver=process.env.COGNITIVE_LOCAL_MODEL;
const driverHash=sha(readFileSync(driver));
assert.equal(driverHash,"47ff1067d02efae8e07cb493a257b67a61809151ed78e22e3615f84785dcc094");
const fd=openSync(outputPath,"wx",0o600);
const record=row=>{writeSync(fd,JSON.stringify(row)+"\n");fsyncSync(fd);};
async function main() {
  const snapshot=await prisma.mechanicAssertion.findMany({where:{status:"PUBLISHED",source:{active:true,organizationId:null}},orderBy:{id:"asc"},
    select:{id:true,digest:true,uses:true,scope:true,source:{select:{code:true,revision:true,approvedUses:true}}}});
  record({kind:"start",driverHash,graphHash:sha(JSON.stringify(snapshot)),assertions:snapshot.length});
  for(const group of (process.env.ENGINEERING_PANEL_GROUPS??"field,extension,controls,transfer").split(",")){
    const bytes=readFileSync(resolve(panelDir,group,"questions.json"));
    const seal=JSON.parse(readFileSync(resolve(panelDir,group,"seal.json")));
    assert.equal(sha(bytes),seal.questionsSha256);
    record({kind:"form",group,questionsSha256:seal.questionsSha256,keySha256:seal.keySha256});
    for(const item of JSON.parse(bytes)) for(const audience of ["OWNER","SHOP"]) for(const arm of ["A","B","C"]){
      const turns=[item.question,item.followUp].filter(Boolean), clock=performance.now();
      const telemetry={queries:0};
      const passages=arm==="C"?await cognitivePassages(turns,{provider:true,channel:audience==="OWNER"?"CONSUMER_DISPLAY":"B2B_API",telemetry}):[];
      const plan=prepareCognitiveSelection(turns,passages,audience);
      const ctx=JSON.parse(plan.user);
      const schema={type:"object",properties:{answer:{type:"string"}},required:["answer"]};
      let system="Answer the vehicle question concisely.", user=turns.join("\n");
      if(arm!=="A"){
        schema.properties.calculation=plan.schema.properties.calculation;
        schema.required.push("calculation");
        system+=" You may nominate a listed calculation when it answers the request.";
        user+="\n"+JSON.stringify({audience,workshop:ctx.workshop??[],spans:ctx.spans,readings:ctx.readings,
          ...(passages.length?{authorizedPassages:passages.map(p=>p.text)}:{})});
      }
      const row={kind:"reply",arm,audience,group,domain:item.domain,promptSha256:sha(JSON.stringify({schema,system,user})),
        retrieved:passages.flatMap(p=>p.assertionIds??[]),retrievalOperations:telemetry.queries,
        choices:arm==="A"?[]:schema.properties.calculation.enum};
      try{
        const r=JSON.parse(execFileSync(driver,[],{input:JSON.stringify({schema,system,user})+"\n",encoding:"utf8",timeout:90000}));
        const result=JSON.parse(r.raw);
        assert.equal(typeof result.answer,"string");
        Object.assign(row,{answer:result.answer,native:result.answer,nomination:result.calculation??null,input:r.inputTextTokens,output:r.outputTextTokens,tools:[]});
        if(result.calculation && result.calculation!=="none"){
          const validated=applyCognitiveSelection(turns,{calculation:result.calculation,method:"none",passage:"none",contradiction:"none",facts:[]},passages,audience);
          if(validated){
            row.tools=validated.calculations;
            const g=presentEngineeringInquiry(validated,"UNDETERMINED",turns).guidance;
            row.answer=[g.title,g.detail,g.question,...(g.nextChecks??[])].filter(Boolean).join(" ");
          }else row.rejected=true;
        }
      }catch(e){row.error=e.message.slice(0,400);}
      record({...row,ms:Math.round(performance.now()-clock)});
    }
  }
  record({kind:"end"});
}
main().finally(async()=>{closeSync(fd);await prisma.$disconnect()}).catch(e=>{console.error(e);process.exitCode=1});
