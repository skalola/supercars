import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import { authenticateEnterpriseRequest } from "../../modules/enterprise/application/authenticate-api-client.ts";
import { canAccessEnterpriseResource } from "../../modules/enterprise/domain/access-scopes.ts";
import { hashEnterpriseApiSecret, verifyEnterpriseApiSecret } from "../../lib/enterprise/api-credentials.ts";
import { openAutomakerDatabase } from "./automaker-db.mjs";
import { openSupplierDatabase } from "./supplier-db.mjs";
import { quoteRetailerVehicle, resolveRetailerVehicle, retailerQuoteSnapshot } from "./retailer-fitment.mjs";
import { openRetailerDatabase } from "./retailer-db.mjs";
import { openShopDatabase } from "./shop-db.mjs";
import { partnerTasks, requestPartnerProposal, verifyPartnerProposal } from "./partner-delegation.mjs";
import { connectionStore, expectedResults, readSetupForm, renderConnections, verifyClientAgent } from "./connections.mjs";
import { investigateReadOnly } from "./semantic-investigation.mjs";
import { investigate } from "./specialist-intelligence.mjs";
import { vehicleReport, conversationActions, conversationProfiles, fleetCard, workflowCard } from "./conversation.mjs";
import { renderConversation } from "./chat-view.mjs";
import { clientWorkspace, escape, fleetHealth } from "./workspaces.mjs";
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

/**
 * @param {number} port
 * @param {{ blank?: boolean, tls?: { cert: Buffer, key: Buffer }, partnerPorts?: number[],
 *   automakerDatabasePath?: string, supplierDatabasePath?: string, retailerDatabasePath?: string,
 *   shopDatabasePath?: string, connectionFile?: string, firstPartyOrigin?: string }} options
 */
export async function startSandbox(port = 0, { semanticReadOnly, blank = false, tls, partnerPorts = [], automakerDatabasePath, supplierDatabasePath, retailerDatabasePath, shopDatabasePath, connectionFile, firstPartyOrigin } = {}) {
  if (firstPartyOrigin && !/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(firstPartyOrigin)) {
    throw new Error("First-party rehearsal requires an exact HTTP loopback origin");
  }
  const managed = Boolean(connectionFile);
  const connectionSettings = connectionStore(connectionFile);
  const agentChecks = new Set();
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
  operations.retailer.vehicle = { ...operations.retailer.lookup, action: "Resolve VIN and installed equipment",
    operation: "resolve_retailer_vehicle_configuration" };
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
  function feedUrl(client, workflow, vin) {
    const feed = new URL("/feed", registeredOrigins.get(client));
    if (client === "automaker") {
      feed.searchParams.set("vin", mockFeeds.automaker.nominal.vin);
    } else if (client === "supplier") {
      const part = workflow === "handoff" ? supplierSupersession : mockFeeds.supplier.nominal.applications[0];
      feed.searchParams.set("part", part.partId);
      feed.searchParams.set("position", part.position);
    } else if (client === "retailer") {
      feed.searchParams.set("part", mockFeeds.retailer.nominal.product.id);
      if (vin) feed.searchParams.set("vin", vin);
    } else {
      feed.searchParams.set("service", workflow === "lookup" ? shopMaintenanceId : shopJob.id);
    }
    return feed;
  }
  async function runWorkflow(client, workflow, vin) {
    const definition = operations[client][workflow];
    if (!vin && !feedWorkflows[client].includes(workflow)) return definition.run();
    const response = await fetch(feedUrl(client, workflow, vin), { headers: { Authorization: feedAuthorization[client] },
      redirect: "error", signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error("Mock feed unavailable");
    const { version, client: owner, data } = await response.json();
    if (version !== 1 || owner !== client || !data) throw new Error("Invalid mock feed contract");
    if (client === "retailer" && vin) {
      if (data.vehicle?.vin !== vin) return { status: "VIN_NOT_FOUND" };
      return workflow === "vehicle" ? resolveRetailerVehicle(data) : quoteRetailerVehicle(data);
    }
    return definition.run(data);
  }
  const previews = new Map();
  const conversations = new Map();
  const profiles = new Map();
  const credentials = new Map();
  const records = new Map();
  function issueCredential(client, mode, lookupOnly = false) {
    const keyId = `sandbox-${client}-${mode}-${randomBytes(8).toString("hex")}`;
    const secret = randomBytes(32).toString("base64url");
    credentials.set(`${client}:${mode}`, { keyId, authorization: `Bearer scd_test.${keyId}.${secret}` });
    records.set(keyId, { id: keyId, keyId, tenantId: `sandbox-${client}`, name: clients[client].name,
      environment: "test", secretHash: hashEnterpriseApiSecret(secret), active: true, expiresAt: null,
      scopes: lookupOnly ? [clients[client].scope] : [...new Set(Object.values(operations[client]).map(operation => operation.scope))],
      manufacturerSlugs: ["example"], mode, lookupOnly, profile: profiles.get(client) });
  }
  const registeredOrigins = new Map();
  const onboarding = {
    register(client, partnerOrigin, withAgent = true, profile = client) {
      if (!Object.hasOwn(clients, client)) throw new Error("Unknown sandbox client");
      if (registeredOrigins.has(client)) throw new Error("Sandbox client is already onboarded");
      if (!partnerOrigin || partnerOrigin !== partnerOrigins[client]) throw new Error("Origin does not match this mock client");
      if (profile !== client && !(client === "automaker" && profile === "dealer")) throw new Error("Invalid specialist");
      profiles.set(client, profile);
      issueCredential(client, "embed");
      if (withAgent) issueCredential(client, "agent");
      registeredOrigins.set(client, partnerOrigin);
      return {
        client, partnerOrigin, embedUrl: `${origin}/embed/${client}/chat`,
        discoveryUrl: `${origin}/agents/${client}/capabilities`,
        agentAuthorization: credentials.get(`${client}:agent`)?.authorization,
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

  async function invoke(client, mode, authorization, workflow, context = {}) {
    const definition = operations[client][workflow];
    const access = await authorize(client, mode, authorization, definition.resource);
    if (!access.principal) return access;
    if (workflow !== "lookup" && (records.get(access.principal.keyId)?.lookupOnly || (managed && mode === "agent" && !context.previewKey))) {
      return { code: 403, body: { error: "CAPABILITY_NOT_GRANTED" } };
    }
    const respond = data => ({ code: 200, body: { environment: "SANDBOX", client,
      operation: definition.operation, inferenceCalls: 0, data,
      reply: { text: definition.action, cards: [workflowCard(client, workflow, data)].filter(Boolean) },
    } });
    const credentialId = access.principal.keyId;
    const previewKey = context.previewKey ?? credentialId;
    if (workflow === "delegate") {
      if (activeDelegations.has(client)) return { code: 503, body: { error: "PARTNER_AGENT_BUSY" } };
      activeDelegations.add(client);
      const { task, workflow: verificationWorkflow } = partnerTasks[client];
      try {
        const proposal = await requestPartnerProposal(client, feedUrl(client, verificationWorkflow), agentReadAuthorization[client]);
        const result = await runWorkflow(client, verificationWorkflow);
        if (!records.has(credentialId)) return { code: 401, body: { error: "INVALID_API_KEY" } };
        return respond({ task, ...verifyPartnerProposal(client, proposal, result) });
      } catch {
        return { code: 503, body: { error: "PARTNER_AGENT_UNAVAILABLE" } };
      } finally {
        activeDelegations.delete(client);
      }
    }
    if (workflow === "cart") {
      const preview = await runWorkflow(client, "handoff", context.vin);
      if (!records.has(credentialId)) return { code: 401, body: { error: "INVALID_API_KEY" } };
      if (preview.status !== "INTERNAL_DRAFT") return respond({ status: "CART_UNAVAILABLE", reason: preview.status });
      if (context.vin && retailerQuoteSnapshot(preview) !== context.offer) {
        return respond({ status: "CART_UNAVAILABLE", reason: "OFFER_CHANGED" });
      }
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
    const data = await runWorkflow(client, workflow, context.vin);
    if (!records.has(credentialId)) return { code: 401, body: { error: "INVALID_API_KEY" } };
    if (!context.vin && workflow === "handoff" && Object.hasOwn(confirmations, client) && data.status === confirmations[client].previewStatus) {
      previews.set(previewKey, JSON.stringify(data));
    }
    return respond(data);
  }

  let origin;
  /** @type {Record<string, string>} */
  const partnerOrigins = {};
  const partnerServers = [];
  const embedChecks = {
    automaker: ["Which service is due for DM-101?", "The widget explains the fleet score and overdue service."],
    supplier: ["Does sample-pad-kit fit the Touring Sport?", "The widget reports fitment and the evidence behind it."],
    retailer: ["I need front brake pads.", "Select Use sample VIN, then One set. Review the verified fitment and stock, then select Add to cart."],
    shop: ["Book an appointment for sample-pad-service.", "Review the parts and appointment, then reply “confirm booking.” The widget confirms the simulated booking."],
  };
  const iframe = (id, base = "") => `<iframe title="SupercarDash embed" src="${base}/embed/${id}/chat"></iframe>`;
  const siteUrl = id => `${origin}/integrations/${id}`;
  const discovery = id => `${origin}/agents/${id}/capabilities`;
  function framedByMock(req, id) {
    if (req.headers["sec-fetch-dest"] !== "iframe") return false;
    try { return new URL(req.headers.referer).origin === registeredOrigins.get(id); }
    catch { return false; }
  }
  function saveResult(id, key, valid, detail) {
    connectionSettings.update(id, { [key]: {
      status: valid ? "VERIFIED" : "FAILED", detail, checkedAt: new Date().toISOString(),
    } });
  }
  const conversationLifetime = 20 * 60 * 1000;
  async function handleConversation(req, id, mode = "embed", target = null) {
    const embedded = mode === "embed";
    const authorization = embedded ? credentials.get(`${id}:embed`).authorization : req.headers.authorization;
    const access = await authorize(id, mode, authorization, clients[id].resource);
    if (!access.principal) return access;
    const profile = records.get(access.principal.keyId).profile;
    if (!embedded && records.get(access.principal.keyId)?.lookupOnly) {
      return { code: 403, body: { error: "CAPABILITY_NOT_GRANTED" } };
    }
    if (req.method === "GET") {
      if (!embedded) return { code: 200, body: {
        reply: { text: conversationProfiles[profile].greeting, actions: conversationActions(profile) },
      } };
      const ticket = managed && connectionSettings.get(id).installed && framedByMock(req, id) ? connectionSettings.ticket(profile) : undefined;
      return { code: 200, html: renderConversation(id, undefined, ticket, id === "automaker" && framedByMock(req, id) ? target : null, profile) };
    }
    if (req.method !== "POST") return { code: 405, body: { error: "METHOD_NOT_ALLOWED" } };
    if (embedded && req.headers.origin !== origin) return { code: 403, body: { error: "ORIGIN_REQUIRED" } };
    const length = Number(req.headers["content-length"]);
    if (!Number.isInteger(length) || length < 1 || length > 4096 ||
        req.headers["content-type"]?.split(";", 1)[0].trim() !== "application/x-www-form-urlencoded") return { code: 400, body: { error: "INVALID_MESSAGE" } };
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
    const message = (form.get("action") ?? form.get("message"))?.trim();
    if (!message || message.length > 300) return { code: 400, body: { error: "INVALID_MESSAGE" } };

    const now = Date.now();
    for (const [key, session] of conversations) {
      if (session.expiresAt <= now && !session.busy) {
        conversations.delete(key);
        previews.delete(key);
      }
    }
    const existingId = form.get("conversation");
    let session = conversations.get(existingId);
    if (existingId && (!session || session.client !== id || session.credentialId !== access.principal.keyId)) {
      return { code: 409, body: { error: "CONVERSATION_UNAVAILABLE" } };
    }
    if (session && (session.busy || Number(form.get("turn")) !== session.turns.length || session.stage === "done")) {
      return { code: 409, body: { error: "TURN_UNAVAILABLE" } };
    }
    if (!session) {
      if (conversations.size >= 128) return { code: 503, body: { error: "CONVERSATION_LIMIT" } };
      const idToken = randomBytes(20).toString("hex");
      session = { id: idToken, client: id, profile, credentialId: access.principal.keyId, stage: "intent", turns: [], expiresAt: now + conversationLifetime };
      conversations.set(idToken, session);
    }
    session.busy = true;
    try {
      const cards = [];
      const tools = [];
      const execute = async (workflow, target) => {
        if (workflow === "client-preview" || workflow === "client-commit") {
          const commit = workflow === "client-commit";
          if (id === "retailer" || !records.has(session.credentialId) || profiles.get(id)!==profile) return null;
          if (commit && (session.stage !== "client-approval" || !session.pending || message.trim().toLowerCase() !== "approve")) return null;
          const payload = commit ? {profile,target:session.pending.target,expected:session.pending.receipt} : {profile,target};
          const receipt={operation:workflow,status:"HELD",evidence:[]};
          tools.push(receipt);
          try {
            const response=await fetch(registeredOrigins.get(id)+"/client-action",{
              method:"POST",headers:{Authorization:feedAuthorization[id],"Content-Type":"application/json"},
              body:JSON.stringify(payload),redirect:"error",signal:AbortSignal.timeout(3000)});
            if(!response.ok) return null;
            const data=await response.json();
            if(data.target!==payload.target || (commit && data.receipt!==payload.expected)) return null;
            receipt.status=data.status??"PREVIEW";
            receipt.evidence=[data.target,data.receipt];
            return data;
          } catch { return null; }
        }
        if (workflow === "inventory-report" || workflow === "population-report") {
          const dealer = profile === "dealer";
          if (id !== "automaker" || dealer !== (workflow === "inventory-report")) return null;
          const operation = dealer ? "review_inventory_readiness" : "review_fleet_population";
          const receipt = { operation, status: "UNAVAILABLE", evidence: [] };
          tools.push(receipt);
          try {
            const feed = new URL("/feed?report=" + profile, registeredOrigins.get(id));
            const response = await fetch(feed, { headers: { Authorization: feedAuthorization[id] },
              redirect: "error", signal: AbortSignal.timeout(3000) });
            if (!response.ok) return null;
            const result = await response.json();
            if (result.client !== id || result.version !== 1 || result.data.profile !== profile) return null;
            const units = target.toUpperCase().match(/\bDM-\d+\b/g) ?? [];
            const rows = result.data.fleet.filter(row => !units.length || units.includes(row.unit));
            if (units.some(unit => !rows.some(row => row.unit === unit))) return null;
            if (!rows.length || rows.some(row => !Number.isSafeInteger(row.mileage) || !Number.isSafeInteger(row.service_at_miles)
                || row.mileage < 0 || row.service_at_miles < 0 || !row.service)) return null;
            const report = vehicleReport(rows.map(fleetHealth).sort((a,b) => a.remaining - b.remaining), result.data.records, dealer, cards, target);
            receipt.status = "RESOLVED";
            receipt.evidence = rows.map(row => row.unit);
            return report;
          } catch { cards.length = 0; return null; }
        }
        if (workflow === "fleet-unit") {
          const feed = new URL("/feed", registeredOrigins.get(id));
          feed.searchParams.set("unit", target);
          const response = await fetch(feed, { headers: { Authorization: feedAuthorization[id] },
            redirect: "error", signal: AbortSignal.timeout(3000) });
          if (!response.ok) return null;
          const result = await response.json();
          if (result.client !== id || result.version !== 1) return null;
          const health = fleetHealth(result.data);
          cards.push(fleetCard(health));
          tools.push({ operation: "read_fleet_unit", status: "RESOLVED", evidence: [] });
          return health;
        }
        if (id === "automaker" && workflow === "lookup" && target !== mockFeeds.automaker.nominal.vin) return null;
        const result = await invoke(id, mode, authorization, workflow, {
          previewKey: session.id, offer: target, vin: id === "retailer" ? session.vin : undefined,
        });
        if (result.code !== 200) {
          tools.push({ operation: operations[id][workflow].operation, status: result.body.error, evidence: [] });
          return null;
        }
        const data = result.body.data;
        const references = data.quote?.evidenceReferences ?? data.item?.evidenceReferences
          ?? (Array.isArray(data.evidence) ? data.evidence.map(reference => typeof reference === "string" ? reference : reference?.id) : []);
        tools.push({ operation: result.body.operation, status: data.status, evidence: references.filter(value => typeof value === "string") });
        const card = workflowCard(id, workflow, result.body.data);
        if (card) cards.push(card);
        return result.body.data;
      };
      let answer;
      if (session.turns.length >= 22) {
        session.stage = "done";
        answer = "This demo conversation has reached its limit. Start a new conversation to continue.";
      } else {
        if (semanticReadOnly) {
          const read=async()=>{
            const feed=async workflow=>{
              const resource=operations[id][workflow==="fleet"?"lookup":workflow].resource;
              if(!canAccessEnterpriseResource(access.principal.scopes,resource))throw Error("Scope");
              const url=workflow==="fleet"?new URL("/feed?report="+profile,registeredOrigins.get(id)):
                feedUrl(id,workflow,id==="retailer"?mockFeeds.retailer.nominal.vehicles[0].vin:undefined);
              const response=await fetch(url,{headers:{Authorization:feedAuthorization[id]},redirect:"error",signal:AbortSignal.timeout(3000)});
              if(!response.ok)throw Error("Feed");
              const result=await response.json();
              if(result.client!==id||result.version!==1||!records.has(session.credentialId))throw Error("Identity");
              return result.data;
            };
            if(id==="automaker"){
              const [f,v]=await Promise.all([feed("fleet"),feed("lookup")]);
              if(f.profile!==profile)throw Error("Profile");
              return {fleet:f.fleet.map(fleetHealth),records:profile==="dealer"?[]:f.records,
                factory:await clients.automaker.run(v),manufacturer:v.identity?.make,year:v.identity?.year,model:v.identity?.model,vin:v.vin,reminderPolicy:"red or orange only"};
            }
            if(id==="supplier"){
              const [app,next]=await Promise.all([feed("lookup"),feed("handoff")]);
              return {application:clients.supplier.run(app),source:app.sources,rows:app.sources.every(s=>s.status==="PUBLISHED")?app.applications:[],
                successor:handoffs.supplier.run(next),scope:"Touring Sport front only"};
            }
            if(id==="retailer"){
              const r=await feed("followup");
              const q=quoteRetailerVehicle(r);
              return {vehicle:resolveRetailerVehicle(r),product:r.product,stock:r.offers.map(o=>({...o,priceUSD:o.currency==="USD"&&Number.isSafeInteger(o.amountMinor)?o.amountMinor/100:null})),
                totalAvailable:r.offers.reduce((sum,o)=>sum+o.available,0),fit:q.fitment??q.status,
                application:q.fitment==="VERIFIED_DIRECT_FIT"?r.fitmentCatalog.assertions.filter(a=>a.decision==="DIRECT"&&a.partId===r.product.id):[],
                quoteStatus:q.status,
                source:r.fitmentCatalog?.sources,position:"front.brake",priceUnit:"amountMinor = USD cents, only available stock can be quoted"};
            }
            const [maintenance,job,slots]=await Promise.all([feed("lookup"),feed("followup"),feed("handoff")]);
            return {mileageDue:maintenance.maintenance?.serviceRecords?.at(-1)?.mileage+maintenance.maintenance?.intervalMiles,
              openSlotCount:slots.slots.filter(s=>s.available&&s.jobId===job.definition?.id).length,
              maintenance:maintenance.maintenance,timing:clients.shop.run(maintenance),asOf:"2026-12-10",
              job:followups.shop.run(job),availability:handoffs.shop.run(slots)};
          };
          try {
            answer=await investigateReadOnly(session,message,read,semanticReadOnly,tools);
            if(!records.has(session.credentialId))throw Error("Revoked");
          } catch {
            session.stage="done";
            tools.push({operation:"semantic_hold",status:"UNAVAILABLE",evidence:[]});
            answer="Evidence unavailable. Stop any physical task and keep clear until assessed. Call emergency services from safety for immediate danger.";
          }
        } else answer = await investigate(session, message, execute, cards, tools);
      }
      const reply = { text: answer, cards, actions: conversationActions(profile, session.stage), tools };
      session.turns.push({ speaker: "You", text: message }, { speaker: "SupercarDash", ...reply });
      if (session.stage === "done") previews.delete(session.id);
      return embedded ? { code: 200, html: renderConversation(id, session) } : {
        code: 200, body: { conversation: session.id, turn: session.turns.length,
          reply },
      };
    } finally {
      session.busy = false;
    }
  }
  const server = createServer(async (req, res) => {
    let responseHeaders = headers;
    const send = (code, value, contentType = "text/html; charset=utf-8") =>
      res.writeHead(code, { ...responseHeaders, "Content-Type": contentType }).end(value);
    const json = (code, body) => send(code, JSON.stringify(body), "application/json");
    try {
      if (req.headers.host !== new URL(origin).host) return json(400, { error: "INVALID_HOST" });
      if (managed && req.method === "GET" && req.url === "/integrations") {
        return send(200, html("Sandbox Integrations", `<h1>Integrations</h1><p>Install the widget and pair the agent on a synthetic client site.</p><ul>${Object.entries(clients)
          .map(([id, client]) => `<li><a href="/integrations/${id}">${escape(id === "automaker" ? "Vehicle manufacturer" : client.name)}</a></li>`).join("")}<li><a href="/integrations/dealer">Dealer</a></li></ul>`));
      }
      const setup = managed && /^\/integrations\/(automaker|dealer|supplier|retailer|shop)(?:\/(approve|agent))?$/.exec(req.url ?? "");
      if (setup) {
        const [, profile, action] = setup;
        const id = profile === "dealer" ? "automaker" : profile;
        const switching = registeredOrigins.has(id) && profiles.get(id) !== profile;
        const state = switching ? {} : connectionSettings.get(id);
        if (!action && req.method === "GET") return send(200, html("Sandbox integration", renderConnections({
          client: profile, switching, origin, partnerOrigin: partnerOrigins[id], state, snippet: iframe(id, origin),
          discoveryUrl: discovery(id), operation: clients[id].operation,
        }), clients[id].accent));
        if (!action || req.method !== "POST") return json(405, { error: "METHOD_NOT_ALLOWED" });
        if (req.headers.origin !== origin) return json(403, { error: "ORIGIN_REQUIRED" });
        const form = await readSetupForm(req);
        if (!form) return json(400, { error: "INVALID_FORM" });
        if (action === "approve") {
          if (form.get("origin") !== partnerOrigins[id]) return send(400, html("Origin mismatch",
            `<h1>Origin does not match this mock site</h1><a href="${siteUrl(profile)}">Return to Integrations</a>`));
          if (switching) {
            if (agentChecks.has(id)) return json(409, { error: "VERIFICATION_IN_PROGRESS" });
            pairings.revokeAgent(id);
            records.delete(credentials.get(id + ":embed").keyId);
            registeredOrigins.delete(id);
          }
          if (!registeredOrigins.has(id)) {
            onboarding.register(id, partnerOrigins[id], false, profile);
            connectionSettings.update(id, { approvedOrigin: partnerOrigins[id], profile, installed: false,
              widgetResult: null, agent: null, agentResult: null });
          }
        } else {
          if (switching || !registeredOrigins.has(id)) return json(409, { error: "MOCK_ORIGIN_REQUIRED" });
          if (agentChecks.has(id)) return json(409, { error: "VERIFICATION_IN_PROGRESS" });
          agentChecks.add(id);
          try {
            const specialist = state.agent?.specialist === true || form.get("specialist") === "yes";
            if (specialist && !state.agent?.specialist) pairings.revokeAgent(id);
            if (!credentials.has(`${id}:agent`)) issueCredential(id, "agent", !specialist);
            connectionSettings.update(id, { agent: { specialist, discoveryUrl: discovery(id), operation: clients[id].operation, environment: "sandbox" } });
            const result = await verifyClientAgent(discovery(id), clients[id].operation, credentials.get(`${id}:agent`).authorization);
            const valid = result.client === id && result.environment === "SANDBOX" && result.operation === clients[id].operation
              && result.data?.status === expectedResults[id];
            saveResult(id, "agentResult", valid, valid ? result.data.status : "Unexpected capability result");
          } catch {
            saveResult(id, "agentResult", false, "The paired agent could not complete its test request");
          } finally { agentChecks.delete(id); }
        }
        return res.writeHead(303, { ...headers, Location: siteUrl(profile) }).end();
      }
      if (req.method === "GET" && req.url === "/") {
        return send(200, html("Client sandbox", `<h1>SupercarDash client sandbox</h1><p>Local synthetic data. Simulated transactions only.</p>${managed ? '<p><a href="/integrations">Integrations</a></p>' : ""}<ul>${Object.entries(clients)
          .map(([id, client]) => `<li><a href="/sites/${id}">${escape(client.name)}</a> · <a href="${partnerOrigins[id]}">Separate-origin mock site</a></li>`).join("")}</ul>`));
      }
      const integration = /^\/(sites|agents)\/([a-z]+)\/(integration|capabilities)$/.exec(req.url ?? "");
      if (integration && req.method === "GET" && registeredOrigins.has(integration[2])) {
        const [, surface, id, action] = integration;
        if (surface === "agents" && action === "capabilities") {
          const access = await authorize(id, "agent", req.headers.authorization ?? null, clients[id].resource);
          if (!access.principal) return json(access.code, access.body);
          const capabilities = Object.entries(operations[id]).filter(([workflow, operation]) =>
            workflow !== "vehicle" && canAccessEnterpriseResource(access.principal.scopes, operation.resource)
            && (!managed && !records.get(access.principal.keyId)?.lookupOnly || workflow === "lookup")).map(([workflow, operation]) => ({
            operation: operation.operation,
            label: operation.action,
            method: "POST",
            path: `/agents/${id}/lookup${workflowSuffix(workflow)}`,
            input: "EMPTY_BODY",
            effect: workflow === "confirm" || workflow === "cart" ? "PARTNER_SIMULATION" : "READ_ONLY",
            ...(workflow === "confirm" && { requires: operations[id].handoff.operation }),
          }));
          return json(200, { version: 1, environment: "SANDBOX", client: id, capabilities,
            ...(!records.get(access.principal.keyId)?.lookupOnly && { conversation: {
              path: `/agents/${id}/chat`, turnContentType: "application/x-www-form-urlencoded",
            } }),
          });
        }
        if (surface === "sites" && action === "integration") {
          const client = clients[id];
          const snippet = iframe(id, origin);
          const [message, expected] = embedChecks[id];
          return send(200, html("Sandbox integration guide", `<nav><a href="/sites/${id}">Back to client</a></nav>
<h1>${escape(client.name)} integration</h1>
<h2>Verify the site connection</h2>
<p>Approved mock origin <code>${escape(partnerOrigins[id])}</code></p>
<ol><li>Open the <a href="${partnerOrigins[id]}">separate-origin mock site</a> and choose <strong>Chat with SupercarDash</strong>.</li>
<li>Send <q>${escape(message)}</q></li><li>${escape(expected)}</li></ol>
<details><summary>View iframe snippet</summary><pre>${escape(snippet)}</pre>
<p>The sandbox allows this registered mock origin and its own origin to frame the widget. Keep test keys on the server.</p></details>
<h2>Paired agent</h2><p>Discover this pairing’s capabilities from the client server.</p>
<pre>GET /agents/${id}/capabilities
Authorization: Bearer &lt;paired-test-credential&gt;</pre>
<p>Rotate or revoke the paired agent through the local server harness. A replacement credential requires a fresh preview before confirming a simulation.</p>
<p>Use the advertised method and path with an empty body. When a capability has a prerequisite, preview it on the same surface before confirming.</p>`, client.accent));
        }
      }
      const widgetCheck = managed && /^\/embed\/(automaker|supplier|retailer|shop)\/verify$/.exec(req.url ?? "");
      if (widgetCheck) {
        const [, id] = widgetCheck;
        if (req.method !== "POST" || req.headers.origin !== origin || !registeredOrigins.has(id)
          || !connectionSettings.get(id).installed) return json(403, { error: "INSTALLED_WIDGET_REQUIRED" });
        const form = await readSetupForm(req);
        if (!form || !connectionSettings.accepts(profiles.get(id), form.get("ticket"))) return json(403, { error: "WIDGET_CHECK_EXPIRED" });
        const result = await invoke(id, "embed", credentials.get(`${id}:embed`).authorization, "lookup");
        const valid = result.code === 200 && result.body.data?.status === expectedResults[id];
        saveResult(id, "widgetResult", valid, valid ? result.body.data.status : "Unexpected sample result");
        responseHeaders = { ...headers, "Content-Security-Policy": headers["Content-Security-Policy"]
          .replace("frame-ancestors 'self'", `frame-ancestors 'self' ${registeredOrigins.get(id)}`) };
        return send(valid ? 200 : 422, html("Widget connection", `<h1>${valid ? "Widget connected" : "Widget check failed"}</h1>
<p role="status">${valid ? escape(result.body.data.status) : "The expected sample result was missing."}</p>
<p><a href="/embed/${id}/chat">Back to chat</a></p>`));
      }
      const chat = /^\/(embed|agents)\/([a-z]+)\/chat(?:\?context=(DM-(?:101|208|305)))?$/.exec(req.url ?? "");
      if (chat && registeredOrigins.has(chat[2])) {
        const [, surface, id, target] = chat;
        const frameAncestors = ["'self'", registeredOrigins.get(id), firstPartyOrigin].filter(Boolean).join(" ");
        responseHeaders = { ...headers, "Content-Security-Policy": headers["Content-Security-Policy"]
          .replace("frame-ancestors 'self'", `frame-ancestors ${frameAncestors}`) };
        const result = await handleConversation(req, id, surface === "embed" ? "embed" : "agent", target);
        return result.html ? send(result.code, result.html) : json(result.code, result.body);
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
      async chat(message, prior) {
        const body = new URLSearchParams({ message });
        if (prior) {
          body.set("conversation", prior.conversation);
          body.set("turn", String(prior.turn));
        }
        const response = await fetch(origin + "/agents/" + id + "/chat", { method: "POST", body,
          headers: authorization ? { Authorization: authorization } : {}, redirect: "error", signal: AbortSignal.timeout(process.env.SCD_INTELLIGENCE_DATABASE_URL ? 115000 : 5000) });
        return { code: response.status, body: await response.json() };
      },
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
        if (id === "automaker" && req.method === "GET" && path === "/widget-context.js") {
          return res.writeHead(200, { ...headers, "Content-Type": "text/javascript; charset=utf-8" }).end(
            'const frame = document.querySelector("#agent-tools iframe");'
            + 'document.addEventListener("click", event => {'
            + 'const unit = event.target.closest("[data-agent-unit]")?.dataset.agentUnit;'
            + 'if (!frame || !/^DM-(101|208|305)$/.test(unit || "")) return;'
            + 'const url = new URL(frame.src); url.searchParams.set("context", unit); frame.src = url.href;'
            + '});'
          );
        }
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
        if (id!=="retailer" && req.url==="/client-action" && req.method==="POST" && registeredOrigins.has(id)) {
          if(req.headers.authorization!==feedAuthorization[id]) return res.writeHead(401,headers).end();
          const length=Number(req.headers["content-length"]);
          if(!Number.isInteger(length)||length<1||length>512||req.headers["content-type"]!=="application/json")
            return res.writeHead(400,headers).end();
          try {
            const chunks=[];
            for await(const chunk of req) chunks.push(chunk);
            const request=JSON.parse(Buffer.concat(chunks).toString("utf8"));
            if(request.profile!==profiles.get(id)) return res.writeHead(403,headers).end();
            const result=await ({automaker:automakerDb,supplier:supplierDb,shop:shopDb})[id].action(request);
            return res.writeHead(result?200:409,{...headers,"Content-Type":"application/json"}).end(JSON.stringify(result??{}));
          } catch { return res.writeHead(503,headers).end(); }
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
        if (managed && path === "/install-widget" && req.method === "POST") {
          if (req.headers.origin !== partnerOrigins[id] || !registeredOrigins.has(id)) return res.writeHead(403, headers).end();
          const form = await readSetupForm(req);
          if (form?.get("snippet")?.trim() !== iframe(id, origin)) {
            return res.writeHead(400, { ...headers, "Content-Type": "text/html; charset=utf-8" })
              .end(html("Invalid widget code", '<h1>Widget code does not match this site</h1><a href="/">Return to the mock site</a>'));
          }
          connectionSettings.update(id, { installed: true, widgetOrigin: origin, widgetResult: null });
          return res.writeHead(303, { ...headers, Location: "/" }).end();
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
            if (params.has("report")) {
              const profile = profiles.get(id);
              if (params.size !== 1 || params.get("report") !== profile || req.headers.authorization !== feedAuthorization[id]) {
                return res.writeHead(403, headers).end();
              }
              try {
                const fleet = await automakerDb.fleet();
                const records = profile === "dealer" ? [] : (await automakerDb.history()).records.filter(row => row.imported);
                return res.writeHead(200, { ...headers, "Content-Type": "application/json" })
                  .end(JSON.stringify({ version: 1, client: id, data: { profile, fleet, records } }));
              } catch { return res.writeHead(503, headers).end(); }
            }
            const vin = params.get("vin");
            const unit = params.get("unit");
            if (params.size !== 1 || !(unit ? /^DM-\d{3}$/.test(unit) : /^[A-HJ-NPR-Z0-9]{17}$/.test(vin ?? ""))) {
              return res.writeHead(400, headers).end();
            }
            if (unit && req.headers.authorization !== feedAuthorization[id]) return res.writeHead(403, headers).end();
            try {
              data = unit ? await automakerDb.fleetUnit(unit) : await automakerDb.lookup(vin);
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
            const vin = params.get("vin");
            if (params.size !== (vin === null ? 1 : 2) || !/^[a-z0-9-]{1,80}$/.test(part ?? "")
                || (vin !== null && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))) return res.writeHead(400, headers).end();
            if (vin && req.headers.authorization !== feedAuthorization[id]) return res.writeHead(403, headers).end();
            try {
              data = await retailerDb.lookup(part, vin);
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
        if (!managed && !registeredOrigins.has(id)) {
          return res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" })
            .end(html(client.name, `<h1>${escape(client.name)}</h1><p>Waiting for sandbox onboarding.</p>`, client.accent));
        }
        const policy = headers["Content-Security-Policy"].replace("frame-src 'self'", `frame-src ${origin}`)
          + (id === "automaker" ? "; script-src 'self'" : "");
        try {
          const data = await workspaceData(id);
          const installed = !managed || Boolean(registeredOrigins.has(id) && connectionSettings.get(id).installed);
          const installer = installed ? undefined : `<section class="card"><h2>Install SupercarDash</h2>
            ${registeredOrigins.has(id) ? '<form action="/install-widget" method="post"><label>Widget snippet <textarea name="snippet" maxlength="512" required></textarea></label> <button>Install widget</button></form>'
            : `<p>Approve this mock site in <a href="${siteUrl(id)}">Integrations</a> to get its widget snippet.</p>`}</section>`;
          return res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": policy })
            .end(clientWorkspace({ id, name: client.name, data, installer, embedded: installed ? iframe(id, origin) : undefined,
              connectorUrl: managed ? siteUrl(profiles.get(id) ?? id) : `${origin}/sites/${id}` }));
        } catch {
          return res.writeHead(503, headers).end();
        }
      });
      partnerServers.push(partner);
      partnerOrigins[id] = await listen(partner, partnerPorts[index] ?? 0, protocol);
      if (managed) {
        const settings = connectionSettings.get(id);
        if (settings.approvedOrigin === partnerOrigins[id]) {
          onboarding.register(id, partnerOrigins[id], false, settings.profile ?? id);
          if (settings.agent?.discoveryUrl === discovery(id) && settings.agent.operation === clients[id].operation) {
            issueCredential(id, "agent", settings.agent.specialist !== true);
          } else if (settings.agent) {
            connectionSettings.update(id, { agent: null, agentResult: null });
          }
          if (settings.widgetOrigin !== origin && settings.installed) {
            connectionSettings.update(id, { installed: false, widgetResult: null });
          }
        }
      } else if (!blank) onboarding.register(id, partnerOrigins[id]);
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
  const transport = sandboxTransport();
  const connectionFile = process.env.SCD_SANDBOX_CONNECTIONS_FILE
    ?? (process.argv.includes("--integrations") ? join(homedir(), ".supercardash-sandbox-connections.json") : undefined);
  if (connectionFile && !transport.partnerPorts) transport.partnerPorts = [4191, 4192, 4193, 4194];
  const started = await startSandbox(Number(process.env.PORT ?? 4180), { ...transport, connectionFile, firstPartyOrigin: process.env.SCD_SANDBOX_FIRST_PARTY_ORIGIN });
  console.log(`Sandbox sites: ${started.origin}`);
  if (connectionFile) console.log(`Sandbox integrations: ${started.origin}/integrations`);
}
