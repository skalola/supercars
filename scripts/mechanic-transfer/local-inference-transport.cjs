// Preload only in the disposable application-evaluation server. Fail closed on outbound HTTP fetches.
const { execFileSync } = require("node:child_process");
const db = new URL(process.env.DATABASE_URL);
if (
  db.hostname !== "127.0.0.1" ||
  !db.pathname.endsWith("_e2e") ||
  process.env.GROQ_API_KEY !== "offline-intercept-only" ||
  !process.env.COGNITIVE_LOCAL_MODEL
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
    req.headers.get("authorization") !== "Bearer offline-intercept-only"
  )
    throw Error("Offline evaluation transport");
  const body = await req.json();
  const result = JSON.parse(
    execFileSync(process.env.COGNITIVE_LOCAL_MODEL, [], {
      input:
        JSON.stringify({
          schema: body.response_format.json_schema.schema,
          system: body.messages[0].content,
          user: body.messages[1].content,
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
