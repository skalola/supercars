import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { createInquirySession } from "./inquiries.mjs";
import { renderPage } from "./view.mjs";

const credential = process.env.SUPERCARDASH_API_KEY;
const datasetRevisionId = process.env.SUPERCARDASH_DATASET_REVISION;
if (!credential || !datasetRevisionId) {
  console.error("Set SUPERCARDASH_API_KEY and SUPERCARDASH_DATASET_REVISION in the server environment.");
  process.exit(1);
}

const sessions = new Map();
const lifetime = 30 * 60_000;
const port = Number(process.env.PORT ?? 4176);
if (!Number.isSafeInteger(port) || port < 1024 || port > 65535) throw new Error("Use a port between 1024 and 65535.");

createServer(async (request, response) => {
  const headers = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    "X-Content-Type-Options": "nosniff" };
  if (request.headers.host !== `127.0.0.1:${port}`) {
    response.writeHead(400).end();
    return;
  }
  const now = Date.now();
  for (const [key, item] of sessions) if (item.expiresAt <= now) sessions.delete(key);
  const cookie = request.headers.cookie?.match(/(?:^|; )retailer_session=([a-f0-9-]{36})(?:;|$)/)?.[1];
  let session = cookie && sessions.get(cookie);
  if (request.method === "GET" && request.url === "/") {
    if (!session) {
      if (sessions.size >= 25) { response.writeHead(503).end("Local demo session limit reached."); return; }
      const id = randomUUID();
      session = { csrf: randomUUID(), inquiries: createInquirySession({ credential, datasetRevisionId }), expiresAt: now + lifetime };
      sessions.set(id, session);
      response.setHeader("Set-Cookie", `retailer_session=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1800`);
    }
    const view = session.flash ?? session.inquiries.current();
    session.flash = undefined;
    response.writeHead(200, headers).end(renderPage({ ...view, csrf: session.csrf }));
    return;
  }
  if (request.method !== "POST" || request.url !== "/inquiries") { response.writeHead(404).end(); return; }
  if (!session || request.headers.origin !== `http://127.0.0.1:${port}`) { response.writeHead(403).end("Open the parts desk to start a session."); return; }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 8192) { response.writeHead(413).end("Inquiry is too large."); return; }
    chunks.push(chunk);
  }
  const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
  if (form.get("csrf") !== session.csrf) { response.writeHead(403).end("Session could not be verified."); return; }
  if (form.has("reset")) {
    session.inquiries.reset();
    session.flash = undefined;
    response.writeHead(303, { Location: "/" }).end();
    return;
  }
  session.flash = await session.inquiries.send(form.get("choice") ?? form.get("message") ?? "");
  response.writeHead(303, { Location: "/", "Cache-Control": "no-store" }).end();
}).listen(port, "127.0.0.1", () => console.log(`Open http://127.0.0.1:${port}`));
