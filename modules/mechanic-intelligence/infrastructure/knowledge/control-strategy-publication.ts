import {prisma} from "@/lib/prisma";
import {acquireControlExperience,verifyControlExecution,stages,type ControlProgram,type Signals} from "../../domain/control-investigation-strategy";
import {assertGrants,digest,normalized} from "./contracts";
import {publishVerifiedAssertion} from "./publish-verified-assertion";
import {registerSource} from "./workflow";

const policy="policy:public-control-experiment-v1";
const subject="check:single-path-control-investigation";
const object="principle:serial-signal-propagation";
const locator="https://github.com/skalola/supercars/blob/2d659a2/examples/engineering-chapters/model-process-control-feedback.json";
const grants=["STORE","INTERNAL_KNOWLEDGE_REVIEW","SHARED_LEARNING","CONSUMER_DISPLAY","B2B_API"];

// The publication contains only original, reproducible bench experiments.
// No customer incident, training text or field repair outcome enters the program.
export async function registerControlExperiment(code:string,revision:number) {
  if(!/^public-control-bench(?:-[a-z0-9-]{1,48})?$/.test(code) || !Number.isInteger(revision) || revision<1 || revision>10000)throw Error("Invalid bench revision");
  return registerSource({code,revision:String(revision),name:"SupercarDash single-path diagnostic bench",url:locator,
    license:"SupercarDash authored computational experiments",rightsReference:"Original public calibration and independent numerical verification; no field outcomes.",
    organizationId:null,approvedUses:grants});
}
export async function publishControlExperiment(sourceId:string,action:"IMPORT"|"ROLLBACK"="IMPORT") {
  const {program, episodes, verifiedCases} = acquireControlExperience();
  return prisma.$transaction(async tx=>{
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const source=await tx.mechanicKnowledgeSource.findUniqueOrThrow({where:{id:sourceId}});
    assertGrants(source,...grants);
    if(source.organizationId!==null || source.url!==locator || !/^public-control-bench(?:-[a-z0-9-]{1,48})?$/.test(source.code) ||
      source.license!=="SupercarDash authored computational experiments" || !/^[1-9][0-9]{0,4}$/.test(source.revision))throw Error("Ineligible publication source");
    const row=normalized({subject,predicate:"EXPLAINED_BY",object,scope:"general",locator,
      statement:"Compare the delivered drive, independent physical response and reported feedback in a single-path activation test.",
      conditions:["Direct single-path activation under one operating condition","No inverse, parallel, latched or intermittent control"],competencies:[],uses:grants.slice(-2)});
    return publishVerifiedAssertion(tx,source,row,{policy,program,programDigest:digest(program),verification:"INDEPENDENT_NUMERICAL_BENCH",acquisition:{episodes,verifiedCases},repairAuthorization:false},policy,Number(source.revision),action);
  });
}

function validProgram(raw:unknown,remaining:readonly string[]=stages):raw is ControlProgram {
  if(!raw || typeof raw!=="object")return false;
  if("stop" in raw)return Object.keys(raw).length===1 && (raw.stop==="none" || stages.some(s=>s===raw.stop));
  if(!("measure" in raw && typeof raw.measure==="string" && remaining.includes(raw.measure) && "present" in raw && "absent" in raw))return false;
  const next=remaining.filter(s=>s!==raw.measure);
  return Object.keys(raw).length===3 && validProgram(raw.present,next) && validProgram(raw.absent,next);
}
type ControlReuseDecision = "NO_PUBLISHED_STRATEGY" | "VERIFICATION_REJECTION" |
  "RETRIEVAL_FAILURE" | "EVIDENCE_INSUFFICIENCY" | "VERIFIED_REUSE";

export async function investigateWithPublishedControl(
  signals: Signals,
  audience: "SHOP" | "OWNER",
  tenant?: string,
  onDecision?: (decision: ControlReuseDecision) => void,
) {
  const use=audience==="SHOP"?"B2B_API":"CONSUMER_DISPLAY";
  const rows=await prisma.mechanicAssertion.findMany({where:{subject,object,predicate:"EXPLAINED_BY",status:"PUBLISHED",scope:"general",
    source:{active:true,OR:[{organizationId:null},...(audience==="SHOP" && tenant ? [{organizationId:tenant}]:[])]}},
    select:{id:true,affirmed:true,uses:true,author:true,revision:true,reviewNote:true,source:{select:{organizationId:true,revision:true,url:true,approvedUses:true}}},take:3}).catch((error: unknown) => {
      onDecision?.("RETRIEVAL_FAILURE");
      throw error;
    });
  if (!rows.length) {
    onDecision?.("NO_PUBLISHED_STRATEGY");
    return;
  }
  const reject = () => { onDecision?.("VERIFICATION_REJECTION"); };
  if (rows.length !== 1) return reject();
  const row=rows[0];
  if(!row.affirmed || row.author!==policy || row.source.organizationId!==null || row.source.url!==locator ||
    row.source.revision!==String(row.revision) || !row.uses.includes(use) ||
    ![use,"SHARED_LEARNING"].every(g=>row.source.approvedUses.includes(g)))return reject();
  let receipt;try {receipt=JSON.parse(row.reviewNote??"null");} catch{return reject();}
  if(receipt?.policy!==policy || receipt.conflict!==false || receipt.repairAuthorization!==false ||
    !validProgram(receipt.program) || digest(receipt.program)!==receipt.programDigest)return reject();
  const execution = verifyControlExecution(receipt.program, signals);
  if (!execution) return reject();
  onDecision?.(execution.completion === "MODEL_RESULT" ? "VERIFIED_REUSE" : "EVIDENCE_INSUFFICIENCY");
  return {id:row.id,revision:row.revision,source:locator,result:execution.result,execution};
}
