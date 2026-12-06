// Loopback-only function-call wire adapter. Actual argument text comes from the Apple model.
const { execFileSync } = require("node:child_process");
const { appendFileSync } = require("node:fs");
const database = new URL(process.env.DATABASE_URL);
if (database.hostname !== "127.0.0.1" || !database.pathname.endsWith("_e2e")
    || !/^parts_tools_[a-f0-9]{7,40}$/.test(database.searchParams.get("schema") ?? "")
    || process.env.GROQ_API_KEY !== "offline-intercept-only" || !process.env.PARTS_LOCAL_DRIVER_LOG || !process.env.COGNITIVE_LOCAL_MODEL) {
  throw Error("Local parts qualification requires a disposable loopback schema, dummy key and driver.");
}
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return original(request);
  if (url.href !== "https://api.groq.com/openai/v1/chat/completions" || request.method !== "POST"
      || request.headers.get("authorization") !== "Bearer offline-intercept-only") throw Error("External network disabled.");
  const body = await request.json();
  const fn = body.tools?.[0]?.function;
  if (!fn || body.tools.length !== 1 || fn.name !== "inspect_parts_evidence" || body.tool_choice?.function?.name !== fn.name) {
    throw Error("Unexpected function declaration.");
  }
  const guided = process.env.PARTS_LOCAL_ARGUMENT_MODE === "guided";
  const system = guided ? body.messages[0].content + "\n" + fn.description : [body.messages[0].content, fn.description, "The server requires this function. Write its JSON argument object as the answer. Use the declared schema exactly.", JSON.stringify(fn.parameters)].join("\n");
  const result = JSON.parse(execFileSync(process.env.COGNITIVE_LOCAL_MODEL, [], {
    input: JSON.stringify({ schema: guided ? fn.parameters : {type:"object", required:["answer"], properties:{answer:{type:"string"}}}, system, user:body.messages[1].content }) + "\n",
    encoding:"utf8", timeout:90000,
  }));
  const decoded = JSON.parse(result.raw);
  if (guided) {
    for (const [name, declaration] of Object.entries(fn.parameters.properties)) {
      if (!Object.hasOwn(decoded, name) && declaration.anyOf?.some(type => type.type === "null")) decoded[name] = null;
    }
  }
  const args = guided ? JSON.stringify(decoded) : decoded.answer;
  appendFileSync(process.env.PARTS_LOCAL_DRIVER_LOG, JSON.stringify({guided, generated:result.raw, system, user:body.messages[1].content, functionName:fn.name, rawArguments:args, model:result.model, inputTextTokens:result.inputTextTokens, outputTextTokens:result.outputTextTokens, elapsedMs:result.elapsedMs}) + "\n");
  return Response.json({ choices:[{message:{tool_calls:[{function:{name:fn.name,arguments:args}}]}}],
    usage:{prompt_tokens:result.inputTextTokens,completion_tokens:result.outputTextTokens,total_tokens:result.inputTextTokens+result.outputTextTokens} });
};
