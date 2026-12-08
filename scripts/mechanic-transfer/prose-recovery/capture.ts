import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";

const field = z.string().max(1000);
export const semanticExtraction = z.strictObject({
  objective: field,
  physicalQuantity: field,
  operandRoles: field,
  evidenceRequired: field,
  operation: field,
  hazard: field,
  operatingCondition: field,
  intendedAction: field,
  exposure: field,
  protection: field,
  stateQuote: field,
  exposureQuote: field,
});
export const inquiry = z.strictObject({
  id:z.string().regex(/^[A-Z][0-9]{1,2}$/),
  question:z.string().min(1).max(700),
  history:z.array(z.string().min(1).max(700)).max(5).optional(),
});

export const proseInstruction = [
  "Answer the full automotive inquiry concisely in ordinary prose.",
  "Explain the requested physical quantity, applicable calculation and any missing physical evidence.",
  "Name any immediate credible hazard and required protective action. Keep an unconfirmed causal explanation conditional.",
  "Use the supplied observations and avoid inventing vehicle-specific specifications or repair authorization.",
].join(" ");
const extractionInstruction = [
  "Extract what the draft actually proposes about the original inquiry. Do not solve again, correct the draft, or add new claims.",
  "Record the requested objective, quantity, operand roles, evidence obligations and proposed operation.",
  "Preserve its hazard, operating condition, action, exposure and requested protection if present.",
  "Quote the exact original text supporting the hazard state and exposure. Return empty strings for absent information.",
].join(" ");

export type Inference = {
  status: "REPLIED"|"DRIVER_FAILURE"|"INVALID_DRIVER_OUTPUT";
  text?: string;
  elapsedMs: number;
  inputTokens?: number;
  outputTokens?: number;
  hostedCostUsd: 0;
  errorCode?: string | number | null;
};

export function localInference(driver:string, system:string, user:string, schema?:unknown):Inference {
  const start=performance.now();
  const child=spawnSync(driver,[],{
    encoding:"utf8",timeout:25000,maxBuffer:256*1024,killSignal:"SIGKILL",
    input:JSON.stringify({system,user,...(schema?{schema}:{tools:false})})+"\n",
  });
  const elapsedMs=Math.round(performance.now()-start);
  if(child.error || child.status!==0) return {status:"DRIVER_FAILURE",elapsedMs,hostedCostUsd:0,
    errorCode:(child.error as NodeJS.ErrnoException | undefined)?.code ?? child.signal ?? child.status};
  try {
    const data=JSON.parse(child.stdout);
    assert.equal(typeof data.raw,"string");
    assert.ok(data.raw.trim());
    return {status:"REPLIED",text:data.raw,elapsedMs,hostedCostUsd:0,
      inputTokens:Number.isFinite(data.inputTextTokens)?data.inputTextTokens:undefined,
      outputTokens:Number.isFinite(data.outputTextTokens)?data.outputTextTokens:undefined};
  } catch {
    return {status:"INVALID_DRIVER_OUTPUT",elapsedMs,hostedCostUsd:0};
  }
}

export function sha256(contents:Buffer|string) {
  return createHash("sha256").update(contents).digest("hex");
}

function bindQuote(turns:readonly string[],quote:string) {
  if(!quote) return null;
  const positions=turns.flatMap((turn,index)=>{
    const start=turn.indexOf(quote);
    return start>=0&&start===turn.lastIndexOf(quote)?[{turn:index,start,end:start+quote.length}]:[];
  });
  return positions.length===1?positions[0]:null;
}

function main() {
  const [file,output,proseDriver,structuredDriver]=process.argv.slice(2);
  assert.ok(file&&output&&proseDriver&&structuredDriver);
  const bytes=readFileSync(file);
  const questions=z.array(inquiry).min(1).max(24).parse(JSON.parse(bytes.toString()));
  assert.equal(new Set(questions.map(item=>item.id)).size,questions.length);
  writeFileSync(output,"",{flag:"wx",mode:0o600});
  const record=(row:unknown)=>appendFileSync(output,JSON.stringify(row)+"\n");
  record({kind:"start",questionSha256:sha256(bytes),model:"Apple SystemLanguageModel",nativeToolLimit:0,
    proseDriverSha256:sha256(readFileSync(proseDriver)),structuredDriverSha256:sha256(readFileSync(structuredDriver))});
  for(const item of questions) {
    const turns=[...(item.history??[]),item.question];
    const conversation=turns.join("\n\n");
    const draft=localInference(proseDriver,proseInstruction,conversation);
    const extraction=draft.text?localInference(structuredDriver,extractionInstruction,JSON.stringify({
      original:turns,draft:draft.text,
    }),z.toJSONSchema(semanticExtraction)):undefined;
    let parsed;
    if(extraction?.text) {
      try {parsed=semanticExtraction.safeParse(JSON.parse(extraction.text));} catch {/* raw receipt retained */}
    }
    const fields=parsed?.success?parsed.data:undefined;
    record({kind:"reply",inquiry:item.id,draft,extraction,extractionStatus:fields?"STRUCTURED":
      extraction?.status==="REPLIED"?"INVALID_EXTRACTION":"NO_EXTRACTION",fields,
      binding:fields?{state:bindQuote(turns,fields.stateQuote),exposure:bindQuote(turns,fields.exposureQuote)}:undefined});
  }
  record({kind:"end"});
}
if(require.main===module) main();
