// Run with node --import tsx. Capture only local synthetic product API responses from the existing acceptance suite.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

const [candidateDirectory, output] = process.argv.slice(2);
assert.ok(candidateDirectory && output, "Supply the frozen build directory and a new receipt filename.");
const app = resolve(candidateDirectory);
const load = createRequire(resolve(app, "package.json"));
const { getE2eEnvironment } = load("./tests/e2e/environment.ts");
const local = getE2eEnvironment();
const schema = new URL(local.databaseUrl).searchParams.get("schema");
assert.match(schema ?? "", /^parts_tools_[a-f0-9]{7,40}$/);
assert.equal(local.hostname, "127.0.0.1");
const upstream = new URL(local.baseUrl);
upstream.port = String(Number(local.port) + 1);
const committed = app.split("/").at(-1);
assert.match(committed, /^[a-f0-9]{40}$/);
assert.ok(committed.startsWith(schema.slice("parts_tools_".length)));
const buildId = (await readFile(resolve(app, ".next/BUILD_ID"), "utf8")).trim();
const spec = "tests/e2e/parts-pilot-acceptance.spec.ts";
const specSha256 = createHash("sha256").update(await readFile(resolve(app, spec))).digest("hex");
const receipts = [];
const api = new Set(["/api/v1/parts/enquiries", "/api/v1/parts/usage"]);
const env = { ...process.env, ...local.env, E2E_BASE_URL: local.baseUrl, E2E_REUSE_SERVER: "1", CI: "" };
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", upstream.port], { cwd: app, env, stdio: "inherit" });
const proxy = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, local.baseUrl);
    assert.equal(path.origin, local.baseUrl);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const data = Buffer.concat(chunks);
    const headers = new Headers();
    for (const key of ["accept", "authorization", "content-type", "idempotency-key"]) {
      if (typeof req.headers[key] === "string") headers.set(key, req.headers[key]);
    }
    const started = performance.now();
    const response = await fetch(upstream.origin + path.pathname + path.search, {
      method: req.method, headers, body: data.length ? data : undefined, redirect: "manual",
    });
    const body = Buffer.from(await response.arrayBuffer());
    if (api.has(path.pathname)) {
      receipts.push({ method: req.method, path: path.pathname, request: data.length ? JSON.parse(data) : null,
        httpStatus: response.status, elapsedMs: Math.round(performance.now() - started), response: JSON.parse(body.toString()) });
    }
    const type = response.headers.get("content-type");
    if (type) res.setHeader("content-type", type);
    const location = response.headers.get("location");
    if (location) res.setHeader("location", location);
    res.writeHead(response.status).end(body);
  } catch (error) { console.error(error.message); res.writeHead(502).end(); }
});
try {
  let ready = false;
  for (let attempt = 0; attempt < 60 && server.exitCode === null; attempt++) {
    if (await fetch(upstream.origin + "/login").then(r => r.ok).catch(() => false)) { ready = true; break; }
    await sleep(500);
  }
  assert.ok(ready, "Frozen server failed to start.");
  proxy.listen(Number(local.port), local.hostname);
  await once(proxy, "listening");
  const runner = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test", spec, "--reporter=list"], { cwd: app, env, stdio: "inherit" });
  const [code] = await once(runner, "exit");
  assert.ok(receipts.length, "No product requests reached the application.");
  await writeFile(output, JSON.stringify({ commit: committed, buildId, spec, specSha256, environment: "isolated loopback synthetic partner", suiteExit: code, receipts }, null, 2) + "\n", {flag:"wx"});
  process.exitCode = code ?? 1;
} finally {
  if (proxy.listening) proxy.close();
  server.kill("SIGTERM");
}
