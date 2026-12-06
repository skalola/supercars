// Node --import tsx; requires a frozen production build, disposable loopback schema and Apple model driver.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const [root, output, suppliedPanel] = process.argv.slice(2);
const load = createRequire(resolve(root, "package.json"));
const { getE2eEnvironment } = load("./tests/e2e/environment.ts");
const { fixtureDatabase } = load("./tests/e2e/fixtures.ts");
const { hashEnterpriseApiSecret } = load("./lib/enterprise/api-credentials.ts");
const local = getE2eEnvironment();
const commit = resolve(root).split("/").at(-1);
const schema = new URL(local.databaseUrl).searchParams.get("schema") ?? "";
assert.match(commit, /^[a-f0-9]{40}$/);
assert.match(schema, /^parts_tools_[a-f0-9]{7,40}$/);
assert.ok(commit.startsWith(schema.slice("parts_tools_".length)));
assert.equal(local.hostname, "127.0.0.1");
const driver = process.env.COGNITIVE_LOCAL_MODEL;
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const panelBytes = await readFile(suppliedPanel ?? new URL("../../examples/mechanic-training/integrated-tool-qualification/parts/local-panel.json", import.meta.url));
const panel = JSON.parse(panelBytes);
const driverLog = output + ".jsonl";
await writeFile(driverLog, "", { flag: "wx" });
const transport = fileURLToPath(new URL("parts-local-transport.cjs", import.meta.url));
const org = randomUUID();
const env = { ...process.env, ...local.env, GROQ_API_KEY:"offline-intercept-only", PARTS_LOCAL_DRIVER_LOG:driverLog,
  RECOVERY_AI_ALLOW_COMPANY_PROVIDER:"true", RECOVERY_AI_COMPANY_PROVIDER_ORGANIZATIONS:org,
  GROQ_MODEL:"local-apple-parts", COGNITIVE_LOCAL_MODEL:driver };
const db = fixtureDatabase();
const observations = [];
let server;
try {
  const records = [2020,2021].flatMap((year, i) => {
    const reference = "SYN-CIVIC-" + String(year).slice(-2) + "-FILTER";
    return [{ kind:"APPLICATION", externalId:"application-" + year, productReference:reference, component:"engine air filter",
      make:"Honda", model:"Civic", yearStart:year, yearEnd:year, evidenceReference:"fixture-filter-" + year },
      {kind:"INVENTORY", externalId:"inventory-" + year, productReference:reference, availableQuantity:i ? 20 : 8,
        unitsPerPackage:1, checkedAt:new Date().toISOString(), unitPriceMinor:1200, currency:"USD"}];
  });
  await db.enterpriseOrganization.create({data:{id:org,slug:org,name:"Local parts tool qualification",partnerType:"PARTS_RESELLER"}});
  const {id:revision} = await db.enterpriseEnquiryDatasetRevision.create({data:{organizationId:org,name:"Local parts fixture",classification:"CUSTOMER",sourceReference:"synthetic-source",records,recordCount:records.length,checksum:digest(JSON.stringify(records))}});
  await db.enterpriseEntitlement.create({data:{organizationId:org,environment:"live",operation:"parts.enquiry.execute",startsAt:new Date(0)}});
  await db.enterpriseQuotaPolicy.create({data:{organizationId:org,environment:"live",operation:"parts.enquiry.execute",windowSeconds:86400,requestLimit:panel.length}});
  const keyId = randomBytes(12).toString("hex"), secret = randomBytes(24).toString("hex");
  await db.enterpriseApiCredential.create({data:{organizationId:org,name:"local corporate inquiry",keyId,secretHash:hashEnterpriseApiSecret(secret),environment:"live",status:"ACTIVE",scopes:["parts:enquiry:execute"],manufacturerSlugs:["honda"]}});
  server = spawn(process.execPath, ["--require",transport,"node_modules/next/dist/bin/next","start","--hostname",local.hostname,"--port",local.port], { cwd:root,env,stdio:"inherit" });
  let ready = false;
  for (let i=0; i<60 && server.exitCode === null; i++) {
    if (await fetch(local.baseUrl + "/login").then(r=>r.ok).catch(()=>false)) { ready = true; break; }
    await sleep(500);
  }
  assert.ok(ready);
  for (const item of panel) {
    const inquiry = { datasetRevisionId:revision, vehicle:{mode:"MODEL",make:"Honda",model:"Civic",year:2020},message:item.message };
    const started = performance.now();
    const response = await fetch(local.baseUrl + "/api/v1/parts/enquiries", { method:"POST",redirect:"error",
      headers:{authorization:"Bearer scd_live." + keyId + "." + secret,"Content-Type":"application/json","Idempotency-Key":item.id},
      body:JSON.stringify(inquiry),signal:AbortSignal.timeout(120000) });
    const body = await response.json();
    const run = await db.enterpriseRecoveryAgentRun.findFirst({where:{organizationId:org,idempotencyKey:item.id},
      select:{id:true,status:true,interpretation:true,result:true,providerRequests:true,totalTokens:true,lastErrorCode:true,toolCalls:true}});
    const driverRecords = (await readFile(driverLog,"utf8")).trim().split("\n").filter(Boolean).map(JSON.parse);
    const selected = run?.result?.toolReceipts ?? [];
    const qualification = run?.result?.qualification;
    observations.push({ id:item.id,inquiry,elapsedMs:Math.round(performance.now()-started),status:response.status,response:body,run,
      localCall:driverRecords.findLast(row=>row.user.includes(item.message)) ?? null,
      matchedRequiredTools:item.requiredTools.every(id=>selected.some(r=>r.tool===id && r.status==="MATCHED")),
      reportedExpectedStock:item.expectedStock === undefined ? null : qualification?.stock?.availableQuantity === item.expectedStock });
  }
  const requests = (await readFile(driverLog,"utf8")).trim().split("\n").filter(Boolean).map(JSON.parse);
  await writeFile(output, JSON.stringify({commit,buildId:(await readFile(resolve(root,".next/BUILD_ID"),"utf8")).trim(),
    panelSha256:digest(panelBytes),driverSha256:digest(await readFile(driver)),transportSha256:digest(await readFile(transport)),
    localProviderCalls:requests,records,observations},null,2)+"\n",{flag:"wx"});
} finally {
  if (server) server.kill("SIGTERM");
  await db.enterpriseRecoveryAgentRun.deleteMany({where:{organizationId:org}});
  await db.enterpriseEnquiryConversation.deleteMany({where:{organizationId:org}});
  await db.enterpriseOrganization.deleteMany({where:{id:org}});
  await db.$disconnect();
}
