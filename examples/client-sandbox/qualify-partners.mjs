import assert from "node:assert/strict";
import { startSandbox, sandboxTransport } from "./server.mjs";

const workflows = {
  automaker: { actions: ["lookup"], operation: "resolve_vehicle", status: "RESOLVED" },
  supplier: { actions: ["lookup"], operation: "lookup_application", status: "VERIFIED_DIRECT_FIT" },
  retailer: { actions: ["handoff", "confirm"], operation: "simulate_purchase", status: "SIMULATED_CONFIRMED" },
  shop: { actions: ["handoff", "confirm"], operation: "simulate_booking", status: "SIMULATED_CONFIRMED" },
};
const external = process.argv.includes("--external");
const privateHost = process.argv.includes("--private-host");
const keepOpen = process.argv.includes("--keep-open");
const blank = privateHost || process.argv.includes("--blank");

function privateHostSettings() {
  const transport = sandboxTransport();
  assert.ok(transport.tls, "Private rehearsal requires certificate and key files");
  assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED, "0", "Private rehearsal requires TLS certificate verification");
  const port = Number(process.env.PORT ?? 4180);
  const partnerPorts = transport.partnerPorts ?? [4191, 4192, 4193, 4194];
  assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535 && !partnerPorts.includes(port),
    "Private rehearsal requires a separate unprivileged sandbox port");
  return { port, options: { ...transport, partnerPorts, blank: true } };
}

function waitForShutdown() {
  return new Promise(resolve => {
    const stop = () => {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      resolve();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
}

function sandboxOrigin(value, name) {
  assert.ok(value, `Missing ${name}`);
  const url = new URL(value);
  assert.ok(url.protocol === "https:" && !url.username && !url.password && url.href === url.origin + "/",
    `${name} must be a bare HTTPS sandbox origin`);
  return url.origin;
}

function externalConfiguration() {
  const origin = sandboxOrigin(process.env.SCD_PILOT_SANDBOX_ORIGIN, "SCD_PILOT_SANDBOX_ORIGIN");
  const configured = Object.keys(workflows).map(id => {
    const prefix = `SCD_PILOT_${id.toUpperCase()}`;
    const partner = sandboxOrigin(process.env[prefix + "_ORIGIN"], prefix + "_ORIGIN");
    const key = process.env[prefix + "_KEY"];
    assert.ok(key && /^scd_test\.[\w-]+\.[\w-]+$/.test(key), `${prefix}_KEY must be a test credential`);
    return [id, { partner, key }];
  });
  assert.equal(new Set([origin, ...configured.map(([, entry]) => entry.partner)]).size, 5,
    "The sandbox and four partner origins must be distinct");
  const settings = Object.fromEntries(configured);
  return {
    origin,
    partnerOrigins: Object.fromEntries(configured.map(([id, { partner }]) => [id, partner])),
    pairedAgent: id => connectAgent(origin, id, `Bearer ${settings[id].key}`),
  };
}

function connectAgent(origin, id, authorization) {
  const headers = { Authorization: authorization };
  return {
    discover: () => requestJson(`${origin}/agents/${id}/capabilities`, { headers }),
    lookup: (_, action) => requestJson(`${origin}/agents/${id}/lookup${suffix(action)}`, { method: "POST", headers }),
  };
}

function suffix(action) {
  return action === "lookup" ? "" : `/${action}`;
}

function request(url, init) {
  return fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(5000) });
}

async function requestJson(url, init) {
  const response = await request(url, init);
  assert.equal(response.status, 200, "Paired-agent sandbox request failed");
  return response.json();
}

function resultFromEmbed(html) {
  const content = html.match(/<pre aria-label="Result">([^<]+)<\/pre>/)?.[1];
  assert.ok(content, "Missing embed result");
  const entities = { amp: "&", quot: '"', lt: "<", gt: ">", "#39": "'" };
  return JSON.parse(content.replace(/&(amp|quot|lt|gt|#39);/g, (_, value) => entities[value]));
}

async function checkPartner(sandbox, id, workflow) {
  const { origin } = sandbox;
  const partner = sandbox.partnerOrigins[id];
  const frame = `${origin}/embed/${id}`;
  const site = await request(partner);
  assert.equal(site.status, 200);
  assert.ok((await site.text()).includes(`src="${frame}/chat"`), "Partner site does not host the expected iframe");
  const embed = await request(frame + "/chat");
  assert.equal(embed.status, 200);
  const policy = embed.headers.get("content-security-policy") ?? "";
  assert.ok(policy.split(";").map(value => value.trim()).includes(`frame-ancestors 'self' ${partner}`));

  const agent = sandbox.pairedAgent(id);
  const manifest = await agent.discover();
  assert.equal(manifest.environment, "SANDBOX");
  assert.equal(manifest.client, id);
  for (const action of workflow.actions) {
    const path = `/agents/${id}/lookup${suffix(action)}`;
    const capability = manifest.capabilities.find(entry => entry.path === path);
    assert.ok(capability && capability.method === "POST" && capability.input === "EMPTY_BODY");
    if (action === "confirm") {
      assert.equal(capability.effect, "PARTNER_SIMULATION");
      assert.ok(capability.requires);
    }
  }

  const wrongOrigin = await request(frame + "/lookup", { method: "POST", headers: { Origin: partner } });
  assert.equal(wrongOrigin.status, 403);
  let embedded, paired;
  for (const action of workflow.actions) {
    const response = await request(frame + "/lookup" + suffix(action), { method: "POST", headers: { Origin: origin } });
    assert.equal(response.status, 200);
    embedded = resultFromEmbed(await response.text());
    paired = await agent.lookup(id, action);
    assert.deepEqual(embedded, paired);
  }
  assert.equal(paired.environment, "SANDBOX");
  assert.equal(paired.client, id);
  assert.equal(paired.operation, workflow.operation);
  assert.equal(paired.inferenceCalls, 0);
  assert.equal(paired.data.status, workflow.status);
  switch (id) {
    case "automaker":
      assert.equal(paired.data.trim, "Sport");
      assert.equal(paired.data.factory.transmission, "6-speed manual");
      assert.equal(paired.data.currentInstalledEquipment, "UNKNOWN");
      break;
    case "supplier":
      assert.equal(paired.data.configurationRevision, 2);
      assert.ok(paired.data.sourceRevisions.some(row => row.id === "sample-applications"));
      break;
    case "retailer":
      assert.equal(paired.data.execution, "SIMULATION_ONLY");
      assert.equal(paired.data.preview.quote.productReference, "sample-pad-kit");
      assert.equal(paired.data.preview.quote.quantity, 1);
      break;
    case "shop":
      assert.equal(paired.data.execution, "SIMULATION_ONLY");
      assert.equal(paired.data.preview.jobId, "sample-pad-service");
      assert.deepEqual(paired.data.preview.options.map(option => option.shop), ["West Lane Garage"]);
      break;
  }
  return { client: id, operation: paired.operation, status: paired.data.status, inferenceCalls: paired.inferenceCalls };
}

let sandbox;
try {
  assert.ok(!(external && blank), "Choose either external or blank-start mode");
  assert.ok(!keepOpen || privateHost, "--keep-open requires --private-host");
  if (external) {
    sandbox = externalConfiguration();
  } else {
    const settings = privateHost ? privateHostSettings() : { port: 0, options: { ...sandboxTransport(), blank } };
    sandbox = await startSandbox(settings.port, settings.options);
  }
  if (blank) {
    const agents = {};
    for (const [id, partner] of Object.entries(sandbox.partnerOrigins)) {
      const before = await request(partner);
      assert.doesNotMatch(await before.text(), /<iframe/);
      assert.equal((await request(`${sandbox.origin}/embed/${id}`)).status, 404);
      const pairing = sandbox.onboarding.register(id, partner);
      agents[id] = connectAgent(sandbox.origin, id, pairing.agentAuthorization);
    }
    sandbox.pairedAgent = id => agents[id];
  }
  const results = [];
  for (const [id, workflow] of Object.entries(workflows)) {
    try {
      results.push({ outcome: "PASS", ...await checkPartner(sandbox, id, workflow) });
    } catch (error) {
      let reason = error.cause?.code ?? error.name;
      if (error.code === "ERR_ASSERTION") reason = "CONTRACT_CHECK_FAILED";
      if (error.cause?.message === "bad port") reason = "PORT_BLOCKED_BY_FETCH";
      results.push({ client: id, outcome: "FAIL", reason });
      process.exitCode = 1;
    }
  }
  const mode = external ? "EXTERNAL_FIXTURE_SANDBOX" : privateHost ? "PRIVATE_HTTPS_REHEARSAL"
    : blank ? "LOCAL_BLANK_ONBOARDING" : "LOCAL_SEPARATE_ORIGINS";
  console.log(JSON.stringify({ mode, transport: new URL(sandbox.origin).protocol === "https:" ? "HTTPS" : "HTTP",
    ...(privateHost && { origin: sandbox.origin, partnerOrigins: sandbox.partnerOrigins }), results }, null, 2));
  if (keepOpen && !process.exitCode) {
    console.log("Private listeners ready for browser walkthrough. Stop with Ctrl+C.");
    await waitForShutdown();
  }
} catch (error) {
  const safeMessages = /^(Missing SCD_PILOT_|Private rehearsal requires|Choose either|--keep-open requires)/;
  console.error(error.code === "ERR_ASSERTION" && safeMessages.test(error.message)
    ? error.message : "Sandbox qualification could not start. Verify ports, private HTTPS settings, and test credentials.");
  process.exitCode = 1;
} finally {
  await sandbox?.close?.();
}
