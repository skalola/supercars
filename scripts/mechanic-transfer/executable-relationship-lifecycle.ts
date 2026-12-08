// Reproduce against an isolated local database. Keep the full source outside Git.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { getE2eEnvironment } from "../../tests/e2e/environment";
import { resolveEngineeringRequest } from "../../modules/mechanic-intelligence/domain/physics/engineering-request";

async function main() {
  Object.assign(process.env, getE2eEnvironment().env);
  const { prisma } = await import("../../lib/prisma");
  const { registerSource, revokeGraphSource } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { publishElectricalEnergy, executableRegistry, sourceDigest, electricitySource, electricityRights } =
    await import("../../modules/mechanic-intelligence/infrastructure/knowledge/executable-relationships");
  const bytes = readFileSync(process.argv[2]);
  const hash = sourceDigest(bytes);
  const code = "eia-energy-" + randomUUID();
  const sources:string[] = [];
  const receipts: { stage: string; role: string; result?: string; computation: unknown }[] = [];
  const register = async (order:number) => {
    const source = await registerSource({code,revision:`energy-${order}-${hash}`,name:"US EIA – Measuring electricity",
      organizationId:null,license:"US-GOV-PUBLIC-DOMAIN",rightsReference:electricityRights,url:electricitySource,
      approvedUses:["STORE","INTERNAL_KNOWLEDGE_REVIEW","COMPUTE","CONSUMER_DISPLAY","B2B_API"]});
    sources.push(source.id);
    return source.id;
  };
  const inquiry = "An ohmic DC heater carries 2 A; its electrical resistance is 3 ohm. It runs at constant power for 10 seconds. Calculate its energy in J.";
  async function observe(stage:string, expected:boolean) {
    for (const role of ["SHOP","OWNER"] as const) {
      const registry = await executableRegistry(role === "SHOP" ? "B2B_API" : "CONSUMER_DISPLAY");
      const result = resolveEngineeringRequest([inquiry],role,"G",[],registry);
      const computation = result && "computation" in result.request ? result.request.computation : [];
      assert.equal(registry.some(r => r.id === "steady-electrical-energy"),expected);
      assert.equal(result?.status === "VALIDATED",expected);
      if (expected) {
        assert.equal(result?.title,"energy: 120 J");
        assert.deepEqual(computation.map(step => step.relation),["ohmic-branch","dc-power","steady-electrical-energy"]);
      }
      receipts.push({stage,role,result:result?.title,computation});
    }
    // Optional authenticated capture uses the existing immutable development harness.
    const [form, candidate, output] = process.argv.slice(3);
    if (form && candidate && output && ["published","withdrawn","rollback"].includes(stage)) {
      execFileSync(process.execPath,["--conditions=react-server","--import","tsx","scripts/mechanic-transfer/capture-application-form.ts",form,candidate,output+"-"+stage+".jsonl","--development"],
        {stdio:["ignore","ignore","inherit"],env:{...process.env,MECHANIC_EXECUTABLE_KNOWLEDGE:"1"}});
    }
  }
  try {
    await observe("before publication",false);
    const v1 = await register(1);
    await assert.rejects(publishElectricalEnergy(v1,Buffer.from("unsupported")),/bytes/);
    await publishElectricalEnergy(v1,bytes);
    await observe("published",true);
    const v2 = await register(2);
    await publishElectricalEnergy(v2,bytes);
    await observe("revised",true);
    await revokeGraphSource(v2);
    await observe("withdrawn",false);
    await assert.rejects(publishElectricalEnergy(v2,bytes),/rights/);
    await publishElectricalEnergy(v1,bytes,"ROLLBACK");
    await observe("rollback",true);
    console.log(JSON.stringify({source:electricitySource,sourceHash:hash,receipts},null,2));
  } finally {
    await prisma.mechanicKnowledgeSource.updateMany({where:{id:{in:sources}},data:{active:false}});
    await prisma.$disconnect();
  }
}
main().catch(error => {console.error(error);process.exitCode=1;});
