import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { authenticateEnterpriseRequest } from "../../modules/enterprise/application/authenticate-api-client.ts";
import { canAccessEnterpriseResource } from "../../modules/enterprise/domain/access-scopes.ts";
import { hashEnterpriseApiSecret, verifyEnterpriseApiSecret } from "../../lib/enterprise/api-credentials.ts";
import { openAutomakerDatabase } from "./automaker-db.mjs";
import { openSupplierDatabase } from "./supplier-db.mjs";
import { openRetailerDatabase } from "./retailer-db.mjs";
import { openShopDatabase } from "./shop-db.mjs";
import { partnerTasks, requestPartnerProposal, verifyPartnerProposal } from "./partner-delegation.mjs";
import { clientWorkspace, escape } from "./workspaces.mjs";
import { clients, followups, handoffs, reviews, evidenceReviews, mockFeeds, supplierSupersession, shopJob, shopMaintenanceId } from "./fixtures.mjs";

const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'; frame-ancestors 'self'; form-action 'self'; base-uri 'none'",
};
async function listen(server, port, protocol) {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return `${protocol}://127.0.0.1:${server.address().port}`;
}
const close = server => new Promise(resolve => server.close(resolve));
function html(title, body, accent = "#c5cce1") {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title><style>body{font:16px system-ui;margin:0;background:#111725;color:#f0f3fa}
main{max-width:820px;margin:auto;padding:1.6rem}a{color:${accent}}h1{font-size:clamp(1.5rem,4vw,2.7rem)}section,iframe,pre{box-sizing:border-box;width:100%;border:1px solid #475269;border-radius:12px;background:#1b2539}
section,pre{padding:1rem}iframe{height:390px}pre{white-space:pre-wrap;overflow-wrap:anywhere}button{padding:.68rem 1rem;border:0;border-radius:8px;background:${accent};color:#151a24;font:inherit;font-weight:600}nav{margin-bottom:1rem}</style><main>${body}</main></html>`;
}
const workflowSuffix = workflow => workflow === "lookup" ? "" : `/${workflow}`;
const resultText = (result) => `<pre aria-label="Result">${escape(JSON.stringify(result, null, 2))}</pre>`;

export function sandboxTransport() {
  const { SCD_SANDBOX_TLS_CERT, SCD_SANDBOX_TLS_KEY, SCD_SANDBOX_PARTNER_PORTS } = process.env;
  if (Boolean(SCD_SANDBOX_TLS_CERT) !== Boolean(SCD_SANDBOX_TLS_KEY)) {
    throw new Error("Set both sandbox TLS file paths");
  }
  const tls = SCD_SANDBOX_TLS_CERT ? {
    cert: readFileSync(SCD_SANDBOX_TLS_CERT), key: readFileSync(SCD_SANDBOX_TLS_KEY),
  } : undefined;
  const partnerPorts = SCD_SANDBOX_PARTNER_PORTS?.split(",").map(Number);
  if (partnerPorts && (partnerPorts.length !== 4 || new Set(partnerPorts).size !== 4 ||
      partnerPorts.some(port => !Number.isInteger(port) || port < 1024 || port > 65535))) {
    throw new Error("Specify four distinct unprivileged sandbox partner ports");
  }
  return { tls, partnerPorts, automakerDatabasePath: process.env.SCD_AUTOMAKER_DEMO_DB,
    supplierDatabasePath: process.env.SCD_SUPPLIER_DEMO_DB, retailerDatabasePath: process.env.SCD_RETAILER_DEMO_DB,
    shopDatabasePath: process.env.SCD_SHOP_DEMO_DB };
}

export async function startSandbox(port = 0, { blank = false, tls, partnerPorts = [], automakerDatabasePath, supplierDatabasePath, retailerDatabasePath, shopDatabasePath } = {}) {
  const protocol = tls ? "https" : "http";
  const createServer = handler => tls ? createHttpsServer({ ...tls, minVersion: "TLSv1.2" }, handler) : createHttpServer(handler);
  const operations = Object.fromEntries(Object.entries(clients).map(([id, client]) => [
    id, { lookup: client, followup: { ...client, ...followups[id] }, handoff: { ...client, ...handoffs[id] }, evidence: { ...client, ...evidenceReviews[id] } },
  ]));
  for (const [id, review] of Object.entries(reviews)) operations[id].review = { ...clients[id], ...review };
  const confirmations = {
    retailer: { action: "Confirm simulated purchase", operation: "simulate_purchase", previewStatus: "INTERNAL_DRAFT" },
    shop: { action: "Confirm simulated booking", operation: "simulate_booking", previewStatus: "BOOKING_PREVIEW" },
  };
  for (const [id, confirmation] of Object.entries(confirmations)) {
    operations[id].confirm = { ...operations[id].handoff, ...confirmation };
  }
  for (const [id, task] of Object.entries(partnerTasks)) {
    operations[id].delegate = { ...operations[id][task.workflow], action: "Ask the client agent", operation: "delegate_client_task" };
  }
  operations.retailer.cart = { ...operations.retailer.handoff, action: "Add verified part to cart", operation: "add_verified_part_to_cart" };
  const paths = [automakerDatabasePath, supplierDatabasePath, retailerDatabasePath, shopDatabasePath].filter(Boolean).map(path => resolve(path));
  if (new Set(paths).size !== paths.length) throw new Error("Use a separate database for each mock client");
  const databases = [];
  const closeDatabases = () => Promise.all(databases.map(database => database.close()));
  let automakerDb, supplierDb, retailerDb, shopDb;
  try {
    automakerDb = await openAutomakerDatabase(automakerDatabasePath, mockFeeds.automaker);
    databases.push(automakerDb);
    supplierDb = await openSupplierDatabase(supplierDatabasePath, mockFeeds.supplier.nominal, supplierSupersession);
    databases.push(supplierDb);
    retailerDb = await openRetailerDatabase(retailerDatabasePath, mockFeeds.retailer.nominal);
    databases.push(retailerDb);
    shopDb = await openShopDatabase(shopDatabasePath, mockFeeds.shop.nominal, shopMaintenanceId);
    databases.push(shopDb);
  } catch (error) {
    await closeDatabases();
    throw error;
  }
  const feedAuthorization = Object.fromEntries(Object.keys(clients).map(id =>
    [id, `Bearer ${randomBytes(32).toString("base64url")}`]));
  const agentReadAuthorization = Object.fromEntries(Object.keys(clients).map(id =>
    [id, `Bearer ${randomBytes(32).toString("base64url")}`]));
  const activeDelegations = new Set();
  const transactionPaths = { retailer: "/simulated-order", shop: "/simulated-booking" };
  const feeds = {
    async select(client, scenario) {
      if (!Object.hasOwn(mockFeeds, client) || !Object.hasOwn(mockFeeds[client], scenario)) throw new Error("Unknown mock feed scenario");
      if (client === "automaker") await automakerDb.select(scenario);
      else if (client === "supplier") await supplierDb.select(scenario);
      else if (client === "retailer") await retailerDb.select(scenario);
      else await shopDb.select(scenario);
    },
  };
  const feedWorkflows = { automaker: ["lookup"], supplier: ["lookup", "followup", "handoff", "review"], retailer: ["lookup", "followup", "handoff"],
    shop: ["lookup", "followup", "handoff"] };
  function feedUrl(client, workflow) {
    const feed = new URL("/feed", registeredOrigins.get(client));
    if (client === "automaker") {
      feed.searchParams.set("vin", mockFeeds.automaker.nominal.vin);
    } else if (client === "supplier") {
      const part = workflow === "handoff" ? supplierSupersession : mockFeeds.supplier.nominal.applications[0];
      feed.searchParams.set("part", part.partId);
      feed.searchParams.set("position", part.position);
    } else if (client === "retailer") {
      feed.searchParams.set("part", mockFeeds.retailer.nominal.product.id);
    } else {
      feed.searchParams.set("service", workflow === "lookup" ? shopMaintenanceId : shopJob.id);
    }
    return feed;
  }
  async function runWorkflow(client, workflow) {
    const definition = operations[client][workflow];
    if (!feedWorkflows[client].includes(workflow)) return definition.run();
    const response = await fetch(feedUrl(client, workflow), { headers: { Authorization: feedAuthorization[client] },
      redirect: "error", signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error("Mock feed unavailable");
    const { version, client: owner, data } = await response.json();
    if (version !== 1 || owner !== client || !data) throw new Error("Invalid mock feed contract");
    return definition.run(data);
  }
  const previews = new Map();
  const credentials = new Map();
  const records = new Map();
  function issueCredential(client, mode) {
    const keyId = `sandbox-${client}-${mode}-${randomBytes(8).toString("hex")}`;
    const secret = randomBytes(32).toString("base64url");
    credentials.set(`${client}:${mode}`, { keyId, authorization: `Bearer scd_test.${keyId}.${secret}` });
    records.set(keyId, { id: keyId, keyId, tenantId: `sandbox-${client}`, name: clients[client].name,
      environment: "test", secretHash: hashEnterpriseApiSecret(secret), active: true, expiresAt: null,
      scopes: [...new Set(Object.values(operations[client]).map(operation => operation.scope))], manufacturerSlugs: ["example"], mode });
  }
  const registeredOrigins = new Map();
  const onboarding = {
    register(client, partnerOrigin) {
      if (!Object.hasOwn(clients, client)) throw new Error("Unknown sandbox client");
      if (registeredOrigins.has(client)) throw new Error("Sandbox client is already onboarded");
      if (!partnerOrigin || partnerOrigin !== partnerOrigins[client]) throw new Error("Origin does not match this mock client");
      issueCredential(client, "embed");
      issueCredential(client, "agent");
      registeredOrigins.set(client, partnerOrigin);
      return {
        client, partnerOrigin, embedUrl: `${origin}/embed/${client}`,
        discoveryUrl: `${origin}/agents/${client}/capabilities`,
        agentAuthorization: credentials.get(`${client}:agent`).authorization,
      };
    },
  };
  const pairings = {
    revokeAgent(client) {
      if (!Object.hasOwn(clients, client)) throw new Error("Unknown sandbox client");
      const slot = `${client}:agent`;
      const credential = credentials.get(slot);
      if (!credential) return;
      records.delete(credential.keyId);
      previews.delete(credential.keyId);
      credentials.delete(slot);
    },
    rotateAgent(client) {
      if (!registeredOrigins.has(client)) throw new Error("Sandbox client is not onboarded");
      pairings.revokeAgent(client);
      issueCredential(client, "agent");
    },
  };
  async function authorize(client, mode, authorization, resource) {
    const auth = await authenticateEnterpriseRequest({ authorization, resource,
      repository: { async findByKeyId(id) { return records.get(id) ?? null; } }, verifySecret: verifyEnterpriseApiSecret });
    if (!auth.ok) return { code: auth.status, body: { error: auth.code } };
    const record = records.get(auth.principal.keyId);
    if (!record) return { code: 401, body: { error: "INVALID_API_KEY" } };
    if (auth.principal.tenantId !== `sandbox-${client}` || record.mode !== mode) {
      return { code: 403, body: { error: "PAIRING_SCOPE_REQUIRED" } };
    }
    return { principal: auth.principal };
  }

  async function invoke(client, mode, authorization, workflow) {
    const definition = operations[client][workflow];
    const access = await authorize(client, mode, authorization, definition.resource);
    if (!access.principal) return access;
    const respond = data => ({ code: 200, body: { environment: "SANDBOX", client,
      operation: definition.operation, inferenceCalls: 0, data } });
    const previewKey = access.principal.keyId;
    if (workflow === "delegate") {
      if (activeDelegations.has(client)) return { code: 503, body: { error: "PARTNER_AGENT_BUSY" } };
      activeDelegations.add(client);
      const { task, workflow: verificationWorkflow } = partnerTasks[client];
      try {
        const proposal = await requestPartnerProposal(client, feedUrl(client, verificationWorkflow), agentReadAuthorization[client]);
        const result = await runWorkflow(client, verificationWorkflow);
        if (!records.has(previewKey)) return { code: 401, body: { error: "INVALID_API_KEY" } };
        return respond({ task, ...verifyPartnerProposal(client, proposal, result) });
      } catch {
        return { code: 503, body: { error: "PARTNER_AGENT_UNAVAILABLE" } };
      } finally {
        activeDelegations.delete(client);
      }
    }
    if (workflow === "cart") {
      const preview = await runWorkflow(client, "handoff");
      if (!records.has(previewKey)) return { code: 401, body: { error: "INVALID_API_KEY" } };
      if (preview.status !== "INTERNAL_DRAFT") return respond({ status: "CART_UNAVAILABLE", reason: preview.status });
      const response = await fetch(registeredOrigins.get(client) + "/cart", {
        method: "POST", body: JSON.stringify(preview), headers: { Authorization: feedAuthorization[client], "Content-Type": "application/json" },
        redirect: "error", signal: AbortSignal.timeout(3000),
      });
      if (response.status === 409) return respond({ status: "CART_UNAVAILABLE", reason: "STOCK_OR_PRICE_CHANGED" });
      if (!response.ok) return { code: 503, body: { error: "PARTNER_UNAVAILABLE" } };
      return respond({ status: "CART_READY", item: preview.quote });
    }
    if (workflow === "confirm") {
      if (!previews.has(previewKey)) return { code: 409, body: { error: "PREVIEW_REQUIRED" } };
      const expected = previews.get(previewKey);
      const response = await fetch(registeredOrigins.get(client) + transactionPaths[client], {
        method: "POST", body: expected, headers: { Authorization: feedAuthorization[client], "Content-Type": "application/json" },
        redirect: "error", signal: AbortSignal.timeout(3000),
      });
      if (response.status === 409) {
        if (previews.get(previewKey) === expected) previews.delete(previewKey);
        return { code: 409, body: { error: "PREVIEW_UNAVAILABLE" } };
      }
      if (!response.ok) return { code: 503, body: { error: "PARTNER_UNAVAILABLE" } };
      return respond(await response.json());
    }
    const data = await runWorkflow(client, workflow);
    if (!records.has(previewKey)) return { code: 401, body: { error: "INVALID_API_KEY" } };
    if (workflow === "handoff" && Object.hasOwn(confirmations, client) && data.status === confirmations[client].previewStatus) {
      previews.set(previewKey, JSON.stringify(data));
    }
    return respond(data);
  }

  let origin;
  const partnerOrigins = {};
  const partnerServers = [];
  const iframe = (id, base = "") => `<iframe title="SupercarDash embed" src="${base}/embed/${id}"></iframe>`;
  const server = createServer(async (req, res) => {
    let responseHeaders = headers;
    const send = (code, value, contentType = "text/html; charset=utf-8") =>
      res.writeHead(code, { ...responseHeaders, "Content-Type": contentType }).end(value);
    const json = (code, body) => send(code, JSON.stringify(body), "application/json");
    try {
      if (req.headers.host !== new URL(origin).host) return json(400, { error: "INVALID_HOST" });
      if (req.method === "GET" && req.url === "/") {
        return send(200, html("Client sandbox", `<h1>SupercarDash client sandbox</h1><p>Local synthetic data. Simulated transactions only.</p><ul>${Object.entries(clients)
          .map(([id, client]) => `<li><a href="/sites/${id}">${escape(client.name)}</a> · <a href="${partnerOrigins[id]}">Separate-origin mock site</a></li>`).join("")}</ul>`));
      }
      const integration = /^\/(sites|agents)\/([a-z]+)\/(integration|capabilities)$/.exec(req.url ?? "");
      if (integration && req.method === "GET" && registeredOrigins.has(integration[2])) {
        const [, surface, id, action] = integration;
        if (surface === "agents" && action === "capabilities") {
          const access = await authorize(id, "agent", req.headers.authorization ?? null, clients[id].resource);
          if (!access.principal) return json(access.code, access.body);
          const capabilities = Object.entries(operations[id]).filter(([, operation]) =>
            canAccessEnterpriseResource(access.principal.scopes, operation.resource)).map(([workflow, operation]) => ({
            operation: operation.operation,
            label: operation.action,
            method: "POST",
            path: `/agents/${id}/lookup${workflowSuffix(workflow)}`,
            input: "EMPTY_BODY",
            effect: workflow === "confirm" || workflow === "cart" ? "PARTNER_SIMULATION" : "READ_ONLY",
            ...(workflow === "confirm" && { requires: operations[id].handoff.operation }),
          }));
          return json(200, { version: 1, environment: "SANDBOX", client: id, capabilities });
        }
        if (surface === "sites" && action === "integration") {
          const client = clients[id];
          const snippet = iframe(id, origin);
          return send(200, html("Sandbox integration guide", `<nav><a href="/sites/${id}">Back to client</a></nav>
<h1>${escape(client.name)} integration</h1><h2>Site embed</h2><pre>${escape(snippet)}</pre>
<p>Open the <a href="${partnerOrigins[id]}">separate-origin mock site</a> to test this snippet. The embed accepts framing by that exact registered origin and by the sandbox itself. Form submissions originate inside the sandbox iframe. Keep test credentials on the server.</p>
<h2>Paired agent</h2><p>Discover this pairing’s capabilities from the client server.</p>
<pre>GET /agents/${id}/capabilities
Authorization: Bearer &lt;paired-test-credential&gt;</pre>
<p>Rotate or revoke the paired agent through the local server harness. A replacement credential requires a fresh preview before confirming a simulation.</p>
<p>Use the advertised method and path with an empty body. When a capability has a prerequisite, preview it on the same surface before confirming.</p>`, client.accent));
        }
      }
      const route = /^\/(sites|embed|agents)\/([a-z]+)(\/lookup|\/paired)?(?:\/(followup|handoff|review|confirm|evidence|delegate|cart))?$/.exec(req.url ?? "");
      if (!route || !registeredOrigins.has(route[2])) return json(404, { error: "NOT_FOUND" });
      const [, surface, id, action, extension] = route;
      if (extension && !action) return json(404, { error: "NOT_FOUND" });
      const workflow = extension ?? "lookup";
      const operation = operations[id][workflow];
      if (!operation) return json(404, { error: "NOT_FOUND" });
      const client = clients[id];
      if (surface === "embed") {
        responseHeaders = { ...headers, "Content-Security-Policy":
          headers["Content-Security-Policy"].replace("frame-ancestors 'self'", `frame-ancestors 'self' ${registeredOrigins.get(id)}`) };
      }
      if (surface === "agents" && action === "/lookup" && req.method === "POST") {
        if (req.headers["transfer-encoding"] || Number(req.headers["content-length"] ?? 0) !== 0) {
          return json(400, { error: "NO_INPUT_ON_FIXED_SANDBOX_USE_CASE" });
        }
        const result = await invoke(id, "agent", req.headers.authorization ?? null, workflow);
        return json(result.code, result.body);
      }
      const page = (title, body) => send(200, html(title, body, client.accent));
      const forms = (path, isAgent = false) => Object.entries(operations[id]).filter(([key]) => key !== "confirm").map(([key, definition]) => {
        const suffix = workflowSuffix(key);
        const label = isAgent ? (key === "lookup" ? "Run paired agent" : `${definition.action} via paired agent`) : definition.action;
        return `<form method="post" action="${path}${suffix}"><button>${escape(label)}</button></form>`;
      }).join("");
      if (surface === "sites" && !action && req.method === "GET") {
        return page(client.name, `<nav><a href="/">All clients</a> · <a href="/sites/${id}/integration">Integration guide</a></nav><h1>${escape(client.name)}</h1>
<p>Sandbox only · Synthetic records</p><iframe title="SupercarDash embed" src="/embed/${id}"></iframe>
<section><h2>Paired client agent</h2>${forms(`/sites/${id}/paired`, true)}</section>`);
      }
      if (surface === "embed" && !action && req.method === "GET") {
        return page("SupercarDash embed", `<h1>SupercarDash</h1>${forms(`/embed/${id}/lookup`)}`);
      }
      if (req.method !== "POST" || !((surface === "embed" && action === "/lookup") ||
        (surface === "sites" && action === "/paired"))) return json(404, { error: "NOT_FOUND" });
      if (req.headers.origin !== origin) return json(403, { error: "ORIGIN_REQUIRED" });
      if (req.headers["transfer-encoding"] || Number(req.headers["content-length"] ?? 0) !== 0) {
        return json(400, { error: "NO_INPUT_ON_FIXED_SANDBOX_USE_CASE" });
      }
      const confirmationForm = (path, result) =>
        workflow === "handoff" && Object.hasOwn(confirmations, id) && result.data?.status === confirmations[id].previewStatus
          ? `<form method="post" action="${path}/confirm"><button>${escape(confirmations[id].action)}</button></form>`
          : "";
      if (surface === "embed") {
        const result = await invoke(id, "embed", credentials.get(`${id}:embed`).authorization, workflow);
        if (result.code !== 200) return json(result.code, result.body);
        return page(operation.action, `<h1>${escape(operation.action)}</h1>${resultText(result.body)}${confirmationForm(`/embed/${id}/lookup`, result.body)}<a href="/embed/${id}">Back</a>`);
      }
      const agentResult = await pairedAgent(id).request(id, workflow);
      if (agentResult.code !== 200) return json(agentResult.code, agentResult.body);
      const result = agentResult.body;
      return page("Paired agent result", `<nav><a href="/sites/${id}">Back to client</a></nav><h1>Paired agent result</h1>${resultText(result)}${confirmationForm(`/sites/${id}/paired`, result)}`);
    } catch {
      return json(500, { error: "SANDBOX_LOOKUP_FAILED" });
    }
  });
  function pairedAgent(id) {
    if (!Object.hasOwn(clients, id)) throw new Error("Unknown sandbox client");
    const authorization = credentials.get(`${id}:agent`)?.authorization;
    async function request(target, workflow) {
      if (!Object.hasOwn(operations, target)) throw new Error("Unknown sandbox client");
      if (!Object.hasOwn(operations[target], workflow)) throw new Error("Unknown sandbox workflow");
      return sendAgentRequest(`/agents/${target}/lookup${workflowSuffix(workflow)}`, "POST");
    }
    async function sendAgentRequest(path, method) {
      const response = await fetch(origin + path, { method, headers: authorization ? { Authorization: authorization } : {},
        redirect: "error", signal: AbortSignal.timeout(3000) });
      return { code: response.status, body: await response.json() };
    }
    return {
      request,
      async discover(target = id) {
        if (!Object.hasOwn(clients, target)) throw new Error("Unknown sandbox client");
        const result = await sendAgentRequest(`/agents/${target}/capabilities`, "GET");
        if (result.code !== 200) throw new Error(`Sandbox capability discovery failed (${result.code})`);
        return result.body;
      },
      async lookup(target = id, workflow = "lookup") {
        const result = await request(target, workflow);
        if (result.code !== 200) throw new Error(`Sandbox agent lookup failed (${result.code})`);
        return result.body;
      },
    };
  }
  async function workspaceData(id) {
    switch (id) {
      case "automaker": {
        const [fleet, history] = await Promise.all([automakerDb.fleet(), automakerDb.history()]);
        return { fleet, history };
      }
      case "supplier": {
        const { partId, position } = mockFeeds.supplier.nominal.applications[0];
        const [application, successor] = await Promise.all([
          supplierDb.lookup(partId, position),
          supplierDb.lookup(supplierSupersession.partId, supplierSupersession.position),
        ]);
        return { application: clients.supplier.run(application), successor: handoffs.supplier.run(successor) };
      }
      case "retailer": {
        const [item, cart, order] = await Promise.all([
          retailerDb.lookup(mockFeeds.retailer.nominal.product.id), retailerDb.cart(), retailerDb.order(),
        ]);
        return { item, cart, order };
      }
      case "shop": {
        const [feed, booking] = await Promise.all([shopDb.lookup(shopJob.id), shopDb.booking()]);
        const preview = handoffs.shop.run(feed);
        return { report: followups.shop.run(feed), booking, slot: preview.status === "BOOKING_PREVIEW" ? preview.options[0] : null };
      }
    }
  }

  try {
    origin = await listen(server, port, protocol);
    for (const [index, [id, client]] of Object.entries(clients).entries()) {
      const partner = createServer(async (req, res) => {
        const [path, search] = (req.url ?? "").split("?", 2);
        if (req.headers.host !== new URL(partnerOrigins[id]).host) return res.writeHead(404, headers).end();
        if (id === "automaker" && req.method === "POST" && req.url === "/import-lifetime" && registeredOrigins.has(id)) {
          if (req.headers.origin !== partnerOrigins[id]) return res.writeHead(403, headers).end();
          if (req.headers["transfer-encoding"] || Number(req.headers["content-length"] ?? 0) !== 0) {
            return res.writeHead(400, headers).end();
          }
          try {
            await automakerDb.importArchive();
            return res.writeHead(303, { ...headers, Location: "/" }).end();
          } catch {
            return res.writeHead(503, headers).end();
          }
        }
        const cartWrite = id === "retailer" && req.url === "/cart";
        if ((cartWrite || Object.hasOwn(transactionPaths, id) && req.url === transactionPaths[id]) &&
            req.method === "POST" && registeredOrigins.has(id)) {
          if (req.headers.authorization !== feedAuthorization[id]) return res.writeHead(401, headers).end();
          const length = Number(req.headers["content-length"]);
          if (!Number.isInteger(length) || length < 1 || length > 4096 ||
              req.headers["content-type"] !== "application/json") return res.writeHead(400, headers).end();
          const chunks = [];
          try {
            for await (const chunk of req) chunks.push(chunk);
            const database = id === "retailer" ? retailerDb : shopDb;
            const preview = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            if (cartWrite) return res.writeHead(await retailerDb.saveCart(preview) ? 204 : 409, headers).end();
            const receipt = await database.confirm(preview);
            return res.writeHead(receipt ? 200 : 409, { ...headers, "Content-Type": "application/json" })
              .end(JSON.stringify(receipt ?? { error: "PREVIEW_UNAVAILABLE" }));
          } catch {
            return res.writeHead(503, headers).end();
          }
        }
        if (req.method !== "GET" ||
            !(req.url === "/" || req.url === "/feed" || (Object.hasOwn(feedAuthorization, id) && path === "/feed"))) {
          return res.writeHead(404, headers).end();
        }
        if (path === "/feed") {
          if (!registeredOrigins.has(id)) return res.writeHead(404, headers).end();
          let data;
          if (Object.hasOwn(feedAuthorization, id) && req.headers.authorization !== feedAuthorization[id]) {
            if (req.headers.authorization !== agentReadAuthorization[id]) return res.writeHead(401, headers).end();
          }
          if (id === "automaker") {
            const params = new URLSearchParams(search);
            const vin = params.get("vin");
            if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin ?? "") || params.size !== 1) return res.writeHead(400, headers).end();
            try {
              data = await automakerDb.lookup(vin);
            } catch {
              return res.writeHead(503, headers).end();
            }
            if (!data) return res.writeHead(404, headers).end();
          } else if (id === "supplier") {
            const params = new URLSearchParams(search);
            const part = params.get("part");
            const position = params.get("position");
            if (params.size !== 2 || !/^[a-z0-9-]{1,80}$/.test(part ?? "") ||
                !/^[a-z0-9.]{1,60}$/.test(position ?? "")) return res.writeHead(400, headers).end();
            try {
              data = await supplierDb.lookup(part, position);
            } catch {
              return res.writeHead(503, headers).end();
            }
          } else if (id === "retailer") {
            const params = new URLSearchParams(search);
            const part = params.get("part");
            if (params.size !== 1 || !/^[a-z0-9-]{1,80}$/.test(part ?? "")) return res.writeHead(400, headers).end();
            try {
              data = await retailerDb.lookup(part);
            } catch {
              return res.writeHead(503, headers).end();
            }
          } else {
            const params = new URLSearchParams(search);
            const service = params.get("service");
            if (params.size !== 1 || !/^[a-z0-9-]{1,80}$/.test(service ?? "")) return res.writeHead(400, headers).end();
            try {
              data = await shopDb.lookup(service);
            } catch {
              return res.writeHead(503, headers).end();
            }
          }
          return res.writeHead(200, { ...headers, "Content-Type": "application/json" })
            .end(JSON.stringify({ version: 1, client: id, data }));
        }
        if (!registeredOrigins.has(id)) {
          return res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" })
            .end(html(client.name, `<h1>${escape(client.name)}</h1><p>Waiting for sandbox onboarding.</p>`, client.accent));
        }
        const policy = headers["Content-Security-Policy"].replace("frame-src 'self'", `frame-src ${origin}`);
        try {
          const data = await workspaceData(id);
          return res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": policy })
            .end(clientWorkspace({ id, name: client.name, data, embedded: iframe(id, origin), connectorUrl: `${origin}/sites/${id}` }));
        } catch {
          return res.writeHead(503, headers).end();
        }
      });
      partnerServers.push(partner);
      partnerOrigins[id] = await listen(partner, partnerPorts[index] ?? 0, protocol);
      if (!blank) onboarding.register(id, partnerOrigins[id]);
    }
  } catch (error) {
    await Promise.all([server, ...partnerServers].map(close));
    await closeDatabases();
    throw error;
  }
  return { origin, partnerOrigins: Object.freeze(partnerOrigins), pairedAgent, pairings, onboarding, feeds,
    close: async () => {
      await Promise.all([server, ...partnerServers].map(close));
      await closeDatabases();
    } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const started = await startSandbox(Number(process.env.PORT ?? 4180), sandboxTransport());
  console.log(`Sandbox sites: ${started.origin}`);
}
