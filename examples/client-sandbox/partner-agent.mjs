import { readFileSync } from "node:fs";

const [discovery, operation] = process.argv.slice(2);

async function request(url, method, authorization) {
  const response = await fetch(url, { method, headers: { Authorization: authorization },
    redirect: "error", signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error(`Sandbox request failed (HTTP ${response.status})`);
  return response.json();
}

try {
  let url;
  try { url = new URL(discovery); } catch { throw new Error("Supply a local sandbox capability URL"); }
  const pairing = url.pathname.match(/^\/agents\/(automaker|supplier|retailer|shop)\/capabilities$/);
  if (!["http:", "https:"].includes(url.protocol) || url.hostname !== "127.0.0.1" || !url.port || url.username || url.password ||
      url.search || url.hash || !pairing) throw new Error("Supply a local sandbox capability URL");
  const authorization = readFileSync(0, "utf8").trim();
  if (!/^Bearer scd_test\.[\w-]+\.[\w-]+$/.test(authorization)) throw new Error("Supply the paired test authorization on stdin");
  const manifest = await request(url, "GET", authorization);
  if (manifest.version !== 1 || manifest.environment !== "SANDBOX" || manifest.client !== pairing[1] ||
      !Array.isArray(manifest.capabilities)) throw new Error("Invalid sandbox capability response");
  if (!operation) {
    console.log(JSON.stringify(manifest, null, 2));
  } else {
    const capability = manifest.capabilities.find(entry => entry?.operation === operation);
    const pathPattern = new RegExp(`^/agents/${pairing[1]}/lookup(?:/[a-z]+)?$`);
    if (!capability || capability.method !== "POST" || capability.input !== "EMPTY_BODY" ||
        !pathPattern.test(capability.path) || capability.effect !== "READ_ONLY") {
      throw new Error("Choose a read-only operation advertised by this pairing");
    }
    console.log(JSON.stringify(await request(new URL(capability.path, url.origin), "POST", authorization), null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
