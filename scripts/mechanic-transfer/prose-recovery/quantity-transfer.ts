import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { inquiry, localInference, sha256 } from "./capture";

async function main() {
  const [runtime,verifierFile,questionsFile,sharedFile,driver,output]=process.argv.slice(2);
  assert.ok(runtime&&verifierFile&&questionsFile&&sharedFile&&driver&&output);
  const {offlineObjectiveExtractionSchema,verifyOfflineObjective}=await import(resolve(verifierFile));
  const {describeProblem}=await import(resolve(runtime,
    "modules/mechanic-intelligence/domain/physics/problem.ts"));
  const bytes=readFileSync(questionsFile);
  const items=z.array(inquiry).parse(JSON.parse(bytes.toString()));
  const shared=readFileSync(sharedFile,"utf8").trimEnd().split("\n").map(line=>JSON.parse(line));
  assert.equal(shared[0].questionSha256,sha256(bytes));
  assert.equal(shared.at(-1).kind,"end");
  const requestSchema=z.strictObject({
    target:z.enum([...offlineObjectiveExtractionSchema.shape.target.options,"UNSUPPORTED"]),
    bindings:offlineObjectiveExtractionSchema.shape.bindings,
  });
  const results=[];
  for(const item of items.filter(item=>item.id.startsWith("E"))) {
    const turns=[...(item.history??[]),item.question];
    const {draft}=shared.find(row=>row.inquiry===item.id);
    const model=localInference(driver,[
      "Extract the semantic target and operand roles for this original inquiry.",
      "Return UNSUPPORTED when the requested quantity cannot be expressed precisely in the schema.",
      "Use exact original report clauses for operand quotes. Cite only measurements from the original inquiry.",
      "Treat the initial prose as a hypothesis. Fields must reflect the requested objective and reported evidence.",
    ].join(" "),JSON.stringify({original:turns,draft:draft.text}),z.toJSONSchema(requestSchema));
    const question=describeProblem(turns).ask;
    let candidate:unknown;
    if(model.text) {
      try {
        const parsed=requestSchema.safeParse(JSON.parse(model.text));
        if(parsed.success) candidate=parsed.data.target==="UNSUPPORTED"?"UNSUPPORTED":parsed.data;
      } catch {/* The original reply remains in the model receipt. */}
    }
    const started=performance.now();
    const decision=candidate==="UNSUPPORTED"?{status:"UNSUPPORTED"}:
      candidate===undefined?{status:"INVALID_EXTRACTION"}:
      verifyOfflineObjective(turns.join("\n"),question,candidate);
    results.push({inquiry:item.id,question,model,candidate,decision,
      verificationMs:Math.round(performance.now()-started)});
  }
  writeFileSync(output,JSON.stringify({questionSha256:sha256(bytes),verifierSha256:sha256(readFileSync(verifierFile)),results},null,2),
    {flag:"wx",mode:0o600});
}
main().catch(error=>{console.error(error);process.exitCode=1;});
