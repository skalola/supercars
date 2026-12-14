import { acquireVerifiedStrategy } from "../../domain/physics/acquire-verified-strategy";
import { z } from "zod";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { compileRelationship, relationshipRecord, type RelationshipRecord } from "../../domain/physics/declarative-relationship";
import { authorizedRelationships, type PhysicalRelationship } from "../../domain/physics/relationships";
import { assertGrants, normalized } from "./contracts";
import { publishVerifiedAssertion } from "./publish-verified-assertion";
import { physicalSourcePolicy, physicalSources, verifyPhysicalSource } from "./verified-physical-sources";
import { registerSource } from "./workflow";

const token = z.string().min(1).max(240);
const storedStrategy = z.strictObject({target:token, inputs:z.array(token).max(8),revisions:z.array(token).max(12),
  steps:z.array(z.strictObject({relation:token,target:token})).min(2).max(5)});
const policy = "policy:verified-electrical-energy-v1";
export const electricitySource = "https://www.eia.gov/energyexplained/electricity/measuring-electricity.php";
export const electricityRights = "https://www.eia.gov/about/copyrights_reuse.php";
export const sourceDigest = (bytes:Buffer) => createHash("sha256").update(bytes).digest("hex");

// Source adapters supply restricted data. The generic compiler and planner
// neither evaluate source text nor accept runtime expressions from a model.
function extractElectricalEnergy(bytes:Buffer): RelationshipRecord {
  if (bytes.length > 512_000) throw Error("Source exceeds import bound");
  const text = bytes.toString("utf8").replace(/<[^>]+>/g," ").replace(/\s+/g," ");
  if (!/one watthour is the energy of one watt used for one hour/i.test(text))
    throw Error("The registered source does not support the proposed identity");
  const witness = /a (\d+)-Watt \([^)]*\) light bulb for five hours, you have used (\d+) Wh/i.exec(text);
  if (!witness || Number(witness[1]) * 5 !== Number(witness[2])) throw Error("Source example fails the independent energy check");
  return { format:1, id:"steady-electrical-energy", terms:[{dimension:"energy",exponent:1},{dimension:"power",exponent:-1},{dimension:"time",exponent:-1}],
    applicable:["constant power","steady power","constant input power"], excluded:["varying","intermittent","duty cycle","pwm","changing current","power fluctuates"],
    positive:["time"], assumption:"Electrical input power is constant throughout the measured interval." };
}

export async function publishElectricalEnergy(sourceId:string, bytes:Buffer, action:"IMPORT"|"ROLLBACK"="IMPORT") {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const source = await tx.mechanicKnowledgeSource.findUniqueOrThrow({where:{id:sourceId}});
    assertGrants(source,"STORE","INTERNAL_KNOWLEDGE_REVIEW","COMPUTE");
    const revision = /^energy-([1-9]\d{0,5})-([a-f0-9]{64})$/.exec(source.revision);
    if (!revision || revision[2] !== sourceDigest(bytes) || source.url !== electricitySource ||
        source.rightsReference !== electricityRights || source.organizationId !== null || source.license !== "US-GOV-PUBLIC-DOMAIN")
      throw Error("Expected a rights-approved public EIA source revision bound to these bytes");
    const record = extractElectricalEnergy(bytes);
    const assertion = normalized({subject:"principle:"+record.id,predicate:"PRODUCES",object:"quantity:energy",scope:"general",
      statement:"For constant electrical input power, energy delivered equals power multiplied by elapsed time.",
      locator:electricitySource, conditions:[record.assumption], competencies:[],
      uses:source.approvedUses.filter(use=>["COMPUTE","CONSUMER_DISPLAY","B2B_API"].includes(use))});
    const relation = compileRelationship(record,{version:Number(revision[1]),edition:source.code,source:{id:source.code,revision:source.revision,href:source.url}});
    if (!relation) throw Error("Dimensional verification failed");
    const exercises = [[2,3,10],[4,2,5]].map(([amps,ohms,seconds])=>({
      inquiry:"An ohmic DC heater carries "+amps+" A and its electrical resistance is "+ohms+" ohm. It runs at constant power for "+seconds+" seconds. Calculate its energy in J.",
      expected:amps*amps*ohms*seconds,unit:"J",
    }));
    const strategy = acquireVerifiedStrategy([...authorizedRelationships(),relation],exercises);
    if (!strategy) throw Error("Published relationship failed the independent composition checks");
    const inverseStrategy = acquireVerifiedStrategy([...authorizedRelationships(),relation], [
      {inquiry:"A DC motor receives 480 J of electrical energy over 10 seconds at constant power. Voltage across the motor remains 12 V. Calculate current.",expected:4,unit:"A"},
      {inquiry:"A DC lamp receives 300 J of electrical energy over 5 seconds at constant power. The lamp voltage is 12 V. Calculate current.",expected:5,unit:"A"},
    ]);
    if (!inverseStrategy) throw Error("Inverse relationship composition could not be independently verified");
    return publishVerifiedAssertion(tx,source,assertion,{policy,sourceDigest:revision[2],record,strategy,inverseStrategy},policy,Number(revision[1]),action);
  });
}

export async function publishPhysicalSource(
  code: string,
  bytes: Buffer,
  order: number,
  action: "IMPORT" | "ROLLBACK" = "IMPORT",
) {
  const definition = physicalSources.find(source => source.code === code);
  if (!definition || !Number.isSafeInteger(order) || order < 1 || order > 999_999)
    throw Error("Unknown physical source or invalid publication revision");
  const snapshot = sourceDigest(bytes);
  if (snapshot !== definition.snapshot) throw Error("Source snapshot is outside the verified acquisition manifest");
  const record = verifyPhysicalSource(definition, bytes);
  const registered = await registerSource({
    code,
    name: definition.name,
    url: definition.url,
    license: definition.license,
    rightsReference: definition.rightsReference,
    organizationId: null,
    revision: `physical-${order}-${snapshot}`,
    approvedUses: [...definition.grants],
  });
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const source = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: registered.id } });
    assertGrants(source, ...definition.grants);
    const assertion = normalized({
      subject: "principle:" + record.id,
      predicate: "PRODUCES",
      object: "quantity:" + definition.output,
      scope: "general",
      statement: definition.statement,
      conditions: [record.assumption],
      locator: definition.url,
      competencies: [],
      uses: definition.grants.filter(use => use !== "STORE" && use !== "INTERNAL_KNOWLEDGE_REVIEW"),
    });
    return publishVerifiedAssertion(tx, source, assertion,
      {
        policy: physicalSourcePolicy,
        sourceDigest: snapshot,
        verification: "PINNED_SOURCE_AND_SI_WITNESS",
        repairAuthorization: false,
        record,
      }, physicalSourcePolicy, order, action);
  });
}

export async function executableRegistry(channel:"CONSUMER_DISPLAY"|"B2B_API", tenant?:string, countQuery?:()=>void):Promise<PhysicalRelationship[]> {
  const builtins = authorizedRelationships();
  const uses = ["COMPUTE",channel];
  countQuery?.();
  const rows = await prisma.mechanicAssertion.findMany({
    where:{status:"PUBLISHED",scope:"general",affirmed:true,author:{in:[policy,physicalSourcePolicy]},predicate:"PRODUCES",uses:{hasEvery:uses},
      source:{active:true,organizationId:null,approvedUses:{hasEvery:uses},NOT:{approvedUses:{has:"NONCOMMERCIAL_EVALUATION"}},OR:[
        {url:electricitySource,rightsReference:electricityRights,license:"US-GOV-PUBLIC-DOMAIN"},
        ...physicalSources.map(source=>({code:source.code,url:source.url,rightsReference:source.rightsReference,license:source.license})),
      ]}},
    select:{subject:true,author:true,reviewNote:true,revision:true,source:{select:{code:true,revision:true,url:true}}},
    take:17,
  });
  if (!rows.length || rows.length > 16) return builtins;
  countQuery?.();
  const negations = await prisma.mechanicAssertion.findMany({where:{
    subject:{in:rows.map(row => row.subject)}, predicate:"PRODUCES", status:"PUBLISHED", affirmed:false,
    source:{active:true,OR:[{organizationId:null}, ...(channel === "B2B_API" && tenant ? [{organizationId:tenant}] : [])]},
  },select:{subject:true},distinct:["subject"]});
  const excluded = new Set(negations.map(row => row.subject));
  const extra:PhysicalRelationship[] = [];
  for (const row of rows) {
    if (excluded.has(row.subject)) continue;
    let receipt;
    try { receipt = JSON.parse(row.reviewNote ?? "null"); } catch { continue; }
    if (receipt?.policy !== row.author || receipt.conflict !== false) continue;
    if (row.author === policy) {
      if (row.source.url !== electricitySource || row.source.revision !== `energy-${row.revision}-${receipt.sourceDigest}`) continue;
    } else {
      const definition = physicalSources.find(source=>source.code === row.source.code && source.url === row.source.url);
      if (!definition || receipt.sourceDigest !== definition.snapshot ||
          receipt.verification !== "PINNED_SOURCE_AND_SI_WITNESS" || receipt.repairAuthorization !== false ||
          row.source.revision !== `physical-${row.revision}-${definition.snapshot}` ||
          JSON.stringify(receipt.record) !== JSON.stringify(definition.record)) continue;
    }
    const parsed = relationshipRecord.safeParse(receipt.record);
    if (!parsed.success || row.subject !== "principle:"+parsed.data.id) continue;
    const relationship = compileRelationship(parsed.data,{version:row.revision,edition:row.source.code,
      source:{id:row.source.code,revision:row.source.revision,href:row.source.url}});
    if (!relationship) continue;
    for (const raw of [receipt.strategy, receipt.inverseStrategy]) {
      const strategy = storedStrategy.safeParse(raw);
      if (strategy.success && strategy.data.steps.some(step=>step.relation===relationship.id)) {
        (relationship.verifiedStrategies ??= []).push(strategy.data);
      }
    }
    extra.push(relationship);
  }
  // An ambiguous publication must not shadow another live definition.
  return [...builtins, ...extra.filter(r => !builtins.some(b => b.id === r.id) && extra.filter(x => x.id === r.id).length === 1)];
}
