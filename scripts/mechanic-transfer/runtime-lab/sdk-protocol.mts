// Isolated development harness. The adapter receives scripted Groq wire messages.
// No provider connection, credentials, production imports of the SDK or model-quality score.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { convertEndpoint } from "../../../modules/mechanic-intelligence/domain/physics/interval-units";
const lab = createRequire(resolve(process.argv[2], "package.json"));
const load = (name: string) => import(pathToFileURL(lab.resolve(name)).href);
const { generateText, stepCountIs, tool } = await load("ai");
const { createGroq } = await load("@ai-sdk/groq");
const { z } = await load("zod");
const units = z.enum(["kPa", "Pa", "mm", "m"]);
const inputSchema = z.object({ value: z.number().finite(), from: units, to: units }).strict();
for (const scenario of ["valid", "dimension mismatch", "repeated call"]) {
  let requests = 0;
  let executions = 0;
  const started = performance.now();
  const groq = createGroq({ apiKey: "offline-placeholder", fetch: async (_url: unknown, init: RequestInit) => {
    const { messages, tools } = JSON.parse(String(init.body));
    requests++;
    if (requests === 1) assert.deepEqual(tools.map((t: any) => t.function.name), ["convert"]);
    else {
      const feedback = messages.findLast((m: any) => m.role === "tool");
      assert.ok(feedback);
      assert.match(feedback.content, scenario === "dimension mismatch" ? /incompatible/ : /300000/);
    }
    const again = requests === 1 || scenario === "repeated call";
    const message = again ? {role:"assistant",content:null,tool_calls:[{id:"call"+requests,type:"function",function:{
      name:"convert", arguments:JSON.stringify({value:300,from:"kPa",to:scenario === "dimension mismatch" ? "mm" : "Pa"})}}]} :
      {role:"assistant",content:"Received structured result."};
    return Response.json({id:"offline",created:1,model:"openai/gpt-oss-20b",choices:[{index:0,message,finish_reason:again?"tool_calls":"stop"}]});
  }});
  const result = await generateText({ model:groq("openai/gpt-oss-20b"), prompt:"Convert the reported reading.", maxRetries:0,
    stopWhen:stepCountIs(2), tools:{convert:tool({description:"Convert a measured endpoint between compatible units.",inputSchema,
      execute:async (args: {value:number,from:string,to:string}) => {
        executions++;
        try {return {ok:true,value:convertEndpoint(args.value,args.from,args.to,true),unit:args.to};}
        catch {return {ok:false,reason:"incompatible dimensions"};}
      }})}});
  assert.equal(requests,2);
  assert.equal(executions,scenario === "repeated call" ? 2 : 1);
  console.log(JSON.stringify({scenario,requests,executions,finish:result.finishReason,elapsedMs:Math.round(performance.now()-started)}));
}
