import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import type { TestContext } from "node:test";

export function installLocalCognitiveProvider(t: TestContext) {
  const binary = process.env.COGNITIVE_LOCAL_MODEL;
  assert.ok(binary, "Supply the compiled on-device inference driver for this benchmark");
  t.mock.method(globalThis, "fetch", async (url: RequestInfo | URL, options?: RequestInit) => {
    assert.equal(String(url), "https://api.groq.com/openai/v1/chat/completions");
    const request = JSON.parse(String(options?.body));
    const reply = JSON.parse(
      execFileSync(binary, [], {
        input:
          JSON.stringify({
            schema: request.response_format.json_schema.schema,
            system: request.messages[0].content,
            user: request.messages[1].content,
          }) + "\n",
        encoding: "utf8",
        timeout: 90000,
      }),
    );
    return Response.json({
      choices: [{ message: { content: reply.raw } }],
      usage: {
        prompt_tokens: reply.inputTextTokens,
        completion_tokens: reply.outputTextTokens,
        total_tokens: reply.inputTextTokens + reply.outputTextTokens,
      },
    });
  });
}
