import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { ownsEvaluationListener } from "../scripts/mechanic-transfer/evaluation-listener.mjs";

test("qualification requires a successful response with the nonce of this exact listener", async (t) => {
  const responses = [
    new Response("other-stage"),
    new Response("this-stage", { status: 503 }),
    new Response("this-stage"),
  ];
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.href, "http://127.0.0.1:3100/.well-known/scd-evaluation-listener");
    return responses.shift();
  });
  assert.equal(await ownsEvaluationListener("http://127.0.0.1:3100", "this-stage"), false);
  assert.equal(await ownsEvaluationListener("http://127.0.0.1:3100", "this-stage"), false);
  assert.equal(await ownsEvaluationListener("http://127.0.0.1:3100", "this-stage"), true);
});

test("only the disposable transport responds to its listener probe and it preserves ordinary requests", () => {
  // Exercise Node's request event without allocating an external port or touching the database.
  const script = `
    const assert = require("node:assert/strict");
    const { Server } = require("node:http");
    const server = new Server((request, response) => response.end("application"));
    let value, status, cache;
    const response = {
      writeHead(code, headers) { status = code; cache = headers["Cache-Control"]; },
      end(body) { value = body; },
    };
    server.emit("request", { url: "/.well-known/scd-evaluation-listener" }, response);
    assert.deepEqual([value, status, cache], ["run-specific", 200, "no-store"]);
    server.emit("request", { url: "/login" }, response);
    assert.equal(value, "application");
  `;
  execFileSync(process.execPath, ["--require", "./scripts/mechanic-transfer/local-inference-transport.cjs", "-e", script], {
    env: {
      ...process.env,
      DATABASE_URL: "postgresql://localhost@127.0.0.1/disposable_e2e",
      GROQ_API_KEY: "offline-intercept-only",
      COGNITIVE_LOCAL_MODEL: "unused",
      SCD_EVALUATION_LISTENER_NONCE: "run-specific",
    },
  });
});
