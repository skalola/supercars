// The chapter is cleared for local internal evaluation. Only a loopback inference process receives it.
import { z } from "zod";

const root = "http://127.0.0.1";
export function pilotEndpoint(port = "18174") {
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error("Supply a local inference port.");
  return root + ":" + Number(port);
}

export async function pilotModelInfo(base: string) {
  const response = await fetch(base + "/v1/models", { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Local model inventory returned ${response.status}`);
  const inventory = z.object({ data: z.array(z.object({ id: z.string() })) }).parse(await response.json());
  if (!inventory.data.some(item => item.id === "gpt-oss-20b")) throw new Error("Expected the local pilot weights under alias gpt-oss-20b.");
  const props = await fetch(base + "/props", { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!props.ok) throw new Error("Cannot record the local inference build.");
  const info = await props.json();
  return { model: "gpt-oss-20b", runtime: "llama.cpp", build: info.build_info, file: info.model_path };
}

const completion = z.object({
  model: z.literal("gpt-oss-20b"),
  choices: z.tuple([z.object({ finish_reason: z.string(), message: z.object({ content: z.string() }) })]),
  usage: z.object({ prompt_tokens: z.number().int().nonnegative(), completion_tokens: z.number().int().nonnegative() }),
});

export async function pilotCompletion(base: string, id: string, instructions: string, prompt: string, schema: object, schemaName = "electrical_assessment") {
  const started = performance.now();
  const response = await fetch(base + "/v1/chat/completions", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(120_000),
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "gpt-oss-20b", temperature: 0, seed: 1, max_tokens: 384,
      messages: [{ role: "system", content: instructions }, { role: "user", content: prompt }],
      response_format: { type: "json_schema", json_schema: { name: schemaName, strict: true, schema } } }),
  });
  if (!response.ok) throw new Error(`Local pilot returned HTTP ${response.status} for ${id}`);
  const { choices: [choice], usage } = completion.parse(await response.json());
  return { id, raw: choice.message.content, error: choice.finish_reason === "stop" ? undefined : choice.finish_reason,
    latencyMs: Math.round(performance.now() - started), inputTextTokens: usage.prompt_tokens, outputTextTokens: usage.completion_tokens };
}
