// Direct invocation of the real Next route in an isolated E2E database. No provider or public listener.
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { env, databaseUrl } = require('../tests/e2e/environment.ts').getE2eEnvironment();
assert.equal(new URL(databaseUrl).pathname,'/scd_fitment_e2e');
const org='pilot-'+randomUUID(), other='pilot-'+randomUUID();
Object.assign(process.env,env,{PARTS_SHADOW_BILLING_ORGANIZATIONS:org});
global.fetch=async()=>{throw Error('External HTTP disabled')};
const { prisma:db } = require('../lib/prisma.ts');
const { POST } = require('../app/api/v1/parts/enquiries/route.ts');
const { automotiveDemoRecords } = require('../modules/demand-recovery/domain/automotive-demo.ts');
const { hashEnterpriseApiSecret } = require('../lib/enterprise/api-credentials.ts');
async function run(){
 const ids=[org,other], operation='parts.enquiry.execute', environment='live';
 await db.enterpriseOrganization.createMany({data:ids.map(id=>({id,slug:id,name:"Local pilot fixture",partnerType:"PARTS_RESELLER"}))});
 const records=automotiveDemoRecords(new Date());
 const checksum=createHash('sha256').update(JSON.stringify(records)).digest('hex');
 const revisions=await Promise.all(ids.map(organizationId=>db.enterpriseEnquiryDatasetRevision.create({data:{organizationId,name:"Synthetic fixture",classification:"CUSTOMER",sourceReference:"Synthetic demonstration, no manufacturer authority",records,recordCount:records.length,checksum}})));
 await db.enterpriseEntitlement.create({data:{organizationId:org,environment,operation,startsAt:new Date(0)}});
 await db.enterpriseQuotaPolicy.create({data:{organizationId:org,environment,operation,requestLimit:4,windowSeconds:86400}});
 async function issue(scope){
  const keyId=randomBytes(12).toString('hex'),secret=randomBytes(24).toString('hex');
  await db.enterpriseApiCredential.create({data:{organizationId:org,name:'Pilot exercise',keyId,secretHash:hashEnterpriseApiSecret(secret),environment,status:'ACTIVE',scopes:[scope],manufacturerSlugs:['ferrari']}});
  return 'Bearer scd_live.'+keyId+'.'+secret;
 }
 const credential=await issue("parts:enquiry:execute"), wrongScope=await issue("parts:usage:read");
 const scenarios=JSON.parse(readFileSync('examples/parts-pilot/ferrari-synthetic.json')).scenarios;
 const receipts=[];
 async function submit(index,key,auth=credential,revision=revisions[0].id){
  const payload={datasetRevisionId:revision,message:scenarios[index].message,solutionVersion:"1.0"};
  const req=new Request('http://127.0.0.1/api/v1/parts/enquiries',{method:"POST",headers:{"Authorization":auth,"Idempotency-Key":"pilot-check-"+key,"content-type":"application/json"},body:JSON.stringify(payload)});
  const start=performance.now();
  const res=await POST(req),{data,error,usage}=await res.json();
  receipts.push({index,key,revision,elapsedMs:performance.now()-start,status:res.status,error:error?.code,decision:data?.decisionState,supported:data?.qualification?.fitmentSupported,
    productReference:data?.productReference,evidence:data?.evidenceReferences,tokens:data?.usage?.totalTokens,units:usage?.units,replayed:data?.replayed,runId:data?.runId});
  return receipts.at(-1);
 }
 assert.equal((await submit(0,'unauth','')).status,401);
 assert.equal((await submit(0,'wrong-scope',wrongScope)).status,403);
 assert.equal((await submit(0,'foreign',credential,revisions[1].id)).status,404);
 for (const [index,scenario] of scenarios.entries()){
  const row=await submit(index,scenario.id);
  assert.equal(row.status,201,JSON.stringify(row));
  assert.equal(row.tokens,0);
  assert.equal(row.decision,scenario.expected.decisionState);
  assert.equal(Boolean(row.supported),!!scenario.expected.supported.length);
  for(const s of scenario.expected.supported){
    assert.equal(row.productReference,s.reference);
    assert.deepEqual(row.evidence,s.evidence);
  }
  if(index===0){
    const replay=await submit(index,scenario.id);
    assert.equal(replay.status,200);
    assert.equal(replay.replayed,true);
    assert.equal(replay.units,0);
    assert.equal(replay.runId,row.runId);
  }
 }
 assert.equal((await submit(0,'quota')).status,429);
 assert.equal(await db.enterprisePartsShadowSettlement.count({where:{organizationId:org}}),4);
 writeFileSync('docs/qualification/pilot-fitment/api.json',JSON.stringify({checksum,records,receipts},null,2)+'\n');
 console.log("Next handler: 4 synthetic cases, replay, 3 access negatives and quota passed");
}
run().catch(e=>{console.error(e.message);process.exitCode=1}).finally(async()=>{
 await db.enterprisePartsShadowSettlement.deleteMany({where:{organizationId:org}});
 await db.enterpriseRecoveryAgentRun.deleteMany({where:{organizationId:org}});
 await db.enterpriseEnquiryConversation.deleteMany({where:{organizationId:org}});
 await db.enterpriseOrganization.deleteMany({where:{id:{in:[org,other]}}});
 await db.$disconnect();
});
