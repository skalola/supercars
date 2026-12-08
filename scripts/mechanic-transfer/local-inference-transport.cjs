// Preload only in the disposable application-evaluation server. Fail closed on outbound HTTP fetches.
const { execFileSync } = require("node:child_process");
const hostedKey = process.env.SCD_GROQ_QUALIFICATION_KEY;
let hostedCalls = 0;
const db = new URL(process.env.DATABASE_URL);
if (
  db.hostname !== "127.0.0.1" ||
  !db.pathname.endsWith("_e2e") ||
  process.env.GROQ_API_KEY !== (hostedKey || "offline-intercept-only") ||
  (!hostedKey && !process.env.COGNITIVE_LOCAL_MODEL) ||
  (hostedKey && (!process.env.SCD_EVALUATION_LISTENER_NONCE || process.env.E2E_DATABASE_URL !== process.env.DATABASE_URL))
) {
  throw Error("The local inference transport requires a disposable loopback database and dummy provider key");
}
const localFetch = globalThis.fetch;
const listenerNonce = process.env.SCD_EVALUATION_LISTENER_NONCE;
if (listenerNonce) {
  const { Server } = require("node:http");
  const emit = Server.prototype.emit;
  Server.prototype.emit = function (event, ...args) {
    if (event === "request" && args[0].url === "/.well-known/scd-evaluation-listener") {
      args[1].writeHead(200, { "Cache-Control": "no-store", "Content-Type": "text/plain" });
      args[1].end(listenerNonce);
      return true;
    }
    return emit.call(this, event, ...args);
  };
}
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) return localFetch(req);
  if (
    url.href !== "https://api.groq.com/openai/v1/chat/completions" ||
    req.method !== "POST" ||
    req.headers.get("authorization") !== "Bearer " + (hostedKey || "offline-intercept-only")
  )
    throw Error("Offline evaluation transport");
  if (hostedKey) {
    const body = await req.clone().json();
    if (body.model !== "openai/gpt-oss-20b" || ++hostedCalls > 16) throw Error("Hosted development budget exceeded");
    return localFetch(req, { redirect: "error" });
  }
  const body = await req.json();
  const [instructions, ...turns] = body.messages;
  if (instructions.role !== "system" || !turns.length || turns.some(turn => turn.role !== "user" || typeof turn.content !== "string")) {
    throw Error("Unsupported local evaluation message sequence");
  }
  const result = JSON.parse(
    execFileSync(process.env.COGNITIVE_LOCAL_MODEL, [], {
      input:
        JSON.stringify({
          schema: body.response_format.json_schema.schema,
          system: instructions.content,
          user: turns.map(turn => turn.content).join("\n\n"),
        }) + "\n",
      encoding: "utf8",
      timeout: 90000,
    }),
  );
  return Response.json({
    choices: [{ message: { content: result.raw } }],
    usage: {
      prompt_tokens: result.inputTextTokens,
      completion_tokens: result.outputTextTokens,
      total_tokens: result.inputTextTokens + result.outputTextTokens,
    },
  });
};
