import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import test from "node:test";
import { verifyPartnerProposal } from "./partner-delegation.mjs";
import { startSandbox } from "./server.mjs";

const expected = [
  ["automaker", "resolve_vehicle", "RESOLVED", "Sport"],
  ["supplier", "lookup_application", "VERIFIED_DIRECT_FIT", "sample-applications"],
  ["retailer", "find_parts", "VERIFIED_DIRECT_FIT", "sample-pad-kit"],
  ["shop", "preview_maintenance", "DUE", "Sample oil service"],
];

test("four branded embeds and four independently paired agents reach the expected read-only results", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const { origin } = sandbox;
  const post = path => fetch(origin + path, { method: "POST", headers: { Origin: origin } });
  for (const [id, operation, status, detail] of expected) {
    const site = await fetch(origin + "/sites/" + id);
    assert.equal(site.status, 200);
    const shell = await site.text();
    assert.ok(shell.includes(`src="/embed/${id}"`));
    assert.ok(shell.includes("Run paired agent"));
    const embed = await fetch(origin + "/embed/" + id);
    assert.equal(embed.status, 200);
    const embedded = await post(`/embed/${id}/lookup`);
    assert.equal(embedded.status, 200);
    const agent = await sandbox.pairedAgent(id).lookup();
    assert.equal(agent.client, id);
    assert.equal(agent.operation, operation);
    assert.equal(agent.environment, "SANDBOX");
    assert.equal(agent.inferenceCalls, 0);
    assert.equal(agent.data.status, status);
    assert.ok(JSON.stringify(agent.data).includes(detail));

    const escapeHtml = input => input.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
    const embedResult = await embedded.text();
    assert.ok(embedResult.includes(escapeHtml(JSON.stringify(agent, null, 2))));
    const pairedPage = await post(`/sites/${id}/paired`);
    assert.equal(pairedPage.status, 200);
    const pairedResult = await pairedPage.text();
    assert.ok(pairedResult.includes(escapeHtml(JSON.stringify(agent, null, 2))));
    for (const body of [shell, await embed.text(), embedResult, pairedResult]) {
      assert.doesNotMatch(body, /Bearer|scd_test\./);
    }
  }
});

const followupExpectations = [
  ["automaker", "read_configuration", data => {
    assert.equal(data.status, "CONFIGURATION_RECORDED");
    assert.equal(data.revision, 2);
    assert.equal(data.factory.engine, "2.0L");
    assert.equal(data.installed[0].part.catalogId, "sample-caliper");
    assert.equal(data.installed[0].evidence[0].id, "sample-install-review");
  }],
  ["supplier", "check_conditional_fit", data => {
    assert.equal(data.status, "CONDITIONAL_FIT");
    assert.deepEqual(data.prerequisites.map(row => row.status), ["UNRESOLVED"]);
  }],
  ["retailer", "find_retailer", data => {
    assert.equal(data.status, "AVAILABLE_IN_SAMPLE_STOCK");
    assert.deepEqual(data.offers.map(({ retailer, available }) => [retailer, available]), [["Trackside Supply", 2]]);
  }],
  ["shop", "preview_job_requirements", data => {
    assert.equal(data.status, "RESOLVED");
    assert.equal(data.job.kind, "CONFIRMED_REPAIR");
    assert.deepEqual(data.requirements.map(({ itemId, quantity }) => [itemId, quantity]),
      [["sample-pad-kit", { value: 1, unit: "set" }]]);
  }],
];

const handoffExpectations = [
  ["automaker", "read_factory_schedule", data => {
    assert.equal(data.status, "SCHEDULE_ONLY");
    assert.equal(data.configuration, "FACTORY");
    assert.equal(data.interval, "5000 miles or 12 months");
    assert.equal(data.mileageRemaining, null);
    assert.equal(data.calendarDate, null);
  }],
  ["supplier", "nominate_successor", data => {
    assert.equal(data.status, "POTENTIAL_CANDIDATE");
    assert.equal(data.partId, "sample-successor-kit");
    assert.equal(data.evidence[0].kind, "SUPERSESSION");
  }],
  ["retailer", "preview_parts_quote", data => {
    assert.equal(data.status, "INTERNAL_DRAFT");
    assert.equal(data.approval, "REQUIRED");
    assert.equal(data.execution, "BLOCKED");
    assert.equal(data.quote.unitPriceMinor, 7200);
    assert.equal(data.quote.expiresAt, "2026-12-11T12:00:00.000Z");
    assert.deepEqual(data.quote.evidenceReferences, ["sample-stock-record", "sample-direct"]);
  }],
  ["shop", "preview_booking", data => {
    assert.equal(data.status, "BOOKING_PREVIEW");
    assert.equal(data.approval, "REQUIRED");
    assert.equal(data.execution, "BLOCKED");
    assert.equal(data.jobId, "sample-pad-service");
    assert.deepEqual(data.options, [{ shop: "West Lane Garage", startsAt: "2026-12-17T15:00:00Z" }]);
  }],
];

const reviewExpectations = [
  ["automaker", "review_configuration_rollback", data => {
    assert.equal(data.status, "ROLLBACK_PREVIEW");
    assert.equal(data.currentRevision, 2);
    assert.equal(data.previewRevision, 3);
    assert.equal(data.restoredFrom, 1);
    assert.equal(data.factory.engine, "2.0L");
    assert.deepEqual(data.installed, []);
  }],
  ["supplier", "recheck_withdrawn_fitment", data => {
    assert.equal(data.status, "UNKNOWN");
    assert.deepEqual(data.sourceRevisions, []);
    assert.deepEqual(data.evidence, []);
  }],
];

const evidenceExpectations = ["automaker", "supplier", "retailer", "shop"].map(id => [
  id, "review_evidence_reuse", data => {
    assert.equal(data.verifiedAtRevision, 2);
    assert.deepEqual(data.cases, [
      { name: "UNRELATED_INSTALLATION", revision: 3, status: "REUSABLE", reason: "SCOPED_EVIDENCE_UNAFFECTED",
        reusedFinding: { partId: "sample-pad-kit", status: "VERIFIED_DIRECT_FIT",
          sources: [{ id: "sample-applications", revision: 1 }] } },
      { name: "DISPUTED_BRAKE_INSTALLATION", revision: 3, status: "REVALIDATION_REQUIRED", reason: "EVIDENCE_UNRESOLVED" },
      { name: "WITHDRAWN_SOURCE", revision: 3, status: "REVALIDATION_REQUIRED", reason: "SOURCE_UNAVAILABLE" },
    ]);
  },
]);

for (const [workflow, expectations] of [["followup", followupExpectations], ["handoff", handoffExpectations], ["review", reviewExpectations], ["evidence", evidenceExpectations]]) {
  test(`${workflow} workflows return independently checked results on both surfaces`, async t => {
    const sandbox = await startSandbox();
    t.after(sandbox.close);
    for (const [id, operation, check] of expectations) {
      const result = await sandbox.pairedAgent(id).lookup(id, workflow);
      assert.equal(result.client, id);
      assert.equal(result.operation, operation);
      assert.equal(result.inferenceCalls, 0);
      check(result.data);
      for (const [pagePath, action] of [[`/embed/${id}`, "lookup"], [`/sites/${id}`, "paired"]]) {
        const page = await fetch(sandbox.origin + pagePath);
        assert.ok((await page.text()).includes(`action="${pagePath}/${action}/${workflow}"`));
      }
      for (const path of [`/embed/${id}/lookup/${workflow}`, `/sites/${id}/paired/${workflow}`]) {
        const response = await fetch(sandbox.origin + path, { method: "POST", headers: { Origin: sandbox.origin } });
        assert.equal(response.status, 200);
        const page = await response.text();
        const serialized = page.match(/<pre aria-label="Result">([^<]+)<\/pre>/)?.[1];
        assert.ok(serialized);
        assert.deepEqual(JSON.parse(serialized.replaceAll("&quot;", '"').replaceAll("&amp;", "&")), result);
        assert.doesNotMatch(page, /scd_test\./);
      }
    }
  });
}

test("sandbox rejects absent credentials, wrong client pairing, foreign origin and transaction paths", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const post = (path, headers, body) => fetch(sandbox.origin + path, { method: "POST", headers, body });
  assert.equal((await post("/agents/retailer/lookup")).status, 401);
  await assert.rejects(sandbox.pairedAgent("retailer").lookup("supplier"), /403/);
  assert.equal((await post("/embed/retailer/lookup", { Origin: "https://foreign.example" })).status, 403);
  assert.equal((await post("/embed/retailer/lookup", { Origin: sandbox.origin }, "unexpected")).status, 400);
  await assert.rejects(sandbox.pairedAgent("retailer").lookup("shop", "followup"), /403/);
  assert.equal((await post("/embed/automaker/lookup/followup", { Origin: "https://foreign.example" })).status, 403);
  assert.equal((await post("/agents/retailer/lookup/handoff")).status, 401);
  await assert.rejects(sandbox.pairedAgent("retailer").lookup("shop", "handoff"), /403/);
  assert.equal((await post("/embed/shop/lookup/handoff", { Origin: "https://foreign.example" })).status, 403);
  assert.equal((await post("/embed/shop/lookup/handoff", { Origin: sandbox.origin }, "approve")).status, 400);
  assert.equal((await post("/sites/shop/book", { Origin: sandbox.origin })).status, 404);
  assert.equal((await post("/sites/retailer/checkout", { Origin: sandbox.origin })).status, 404);
});

test("purchase and booking require a preview on each surface and replay the same sandbox receipt", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const { origin } = sandbox;
  const post = path => fetch(origin + path, { method: "POST", headers: { Origin: origin } });
  const receiptIds = new Set();
  for (const [id, operation] of [["retailer", "simulate_purchase"], ["shop", "simulate_booking"]]) {
    const embed = `/embed/${id}/lookup`;
    const site = `/sites/${id}/paired`;
    const agent = sandbox.pairedAgent(id);
    assert.equal((await post(embed + "/confirm")).status, 409);
    await assert.rejects(agent.lookup(id, "confirm"), /409/);
    const preview = await post(embed + "/handoff");
    assert.ok((await preview.text()).includes(`action="${embed}/confirm"`));
    await assert.rejects(agent.lookup(id, "confirm"), /409/);
    const embedded = await post(embed + "/confirm");
    assert.equal(embedded.status, 200);
    const embeddedText = await embedded.text();
    assert.match(embeddedText, /SIMULATED_CONFIRMED/);
    const pairedPreview = await post(site + "/handoff");
    assert.ok((await pairedPreview.text()).includes(`action="${site}/confirm"`));
    const [receipt, retry] = await Promise.all([agent.lookup(id, "confirm"), agent.lookup(id, "confirm")]);
    assert.deepEqual(receipt, retry);
    assert.equal(receipt.operation, operation);
    assert.equal(receipt.inferenceCalls, 0);
    assert.equal(receipt.data.execution, "SIMULATION_ONLY");
    assert.ok(embeddedText.includes(receipt.data.receiptId));
    const paired = await post(site + "/confirm");
    assert.equal(paired.status, 200);
    assert.ok((await paired.text()).includes(receipt.data.receiptId));
    receiptIds.add(receipt.data.receiptId);
    assert.equal((await fetch(origin + embed + "/confirm")).status, 404);
  }
  assert.equal(receiptIds.size, 2);
  assert.equal((await post("/embed/automaker/lookup/confirm")).status, 404);
  await assert.rejects(sandbox.pairedAgent("retailer").lookup("shop", "confirm"), /403/);
  assert.equal((await sandbox.pairedAgent("automaker").lookup("automaker", "followup")).data.revision, 2);
  assert.equal((await sandbox.pairedAgent("supplier").lookup()).data.status, "VERIFIED_DIRECT_FIT");
});

test("integration guides and authenticated discovery match all four pairings", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const expected = {
    automaker: ["resolve_vehicle", "read_configuration", "read_factory_schedule", "review_configuration_rollback"],
    supplier: ["lookup_application", "check_conditional_fit", "nominate_successor", "recheck_withdrawn_fitment"],
    retailer: ["find_parts", "find_retailer", "preview_parts_quote", "simulate_purchase"],
    shop: ["preview_maintenance", "preview_job_requirements", "preview_booking", "simulate_booking"],
  };
  for (const [id, operations] of Object.entries(expected)) {
    const site = await fetch(sandbox.origin + `/sites/${id}`);
    assert.ok((await site.text()).includes(`href="/sites/${id}/integration"`));
    const guide = await fetch(sandbox.origin + `/sites/${id}/integration`);
    assert.equal(guide.status, 200);
    const html = await guide.text();
    assert.ok(html.includes(`src=&quot;${sandbox.origin}/embed/${id}/chat&quot;`));
    assert.ok(html.includes(`GET /agents/${id}/capabilities`));
    assert.doesNotMatch(html, /scd_test\./);
    assert.match(guide.headers.get("content-security-policy"), /frame-ancestors 'self'/);

    const discovery = await sandbox.pairedAgent(id).discover();
    assert.equal(discovery.version, 1);
    assert.equal(discovery.environment, "SANDBOX");
    assert.equal(discovery.client, id);
    assert.deepEqual(discovery.capabilities.map(capability => capability.operation), [...operations.slice(0, 3), "review_evidence_reuse", operations[3], "delegate_client_task",
      ...(id === "retailer" ? ["add_verified_part_to_cart"] : [])]);
    assert.doesNotMatch(JSON.stringify(discovery), /scd_test\./);
    for (const capability of discovery.capabilities) {
      const { path, method, input, effect, requires } = capability;
      assert.equal(method, "POST");
      assert.equal(input, "EMPTY_BODY");
      const route = path.match(/^\/agents\/([a-z]+)\/lookup(?:\/([a-z]+))?$/);
      assert.equal(route?.[1], id);
      if (capability.operation === "add_verified_part_to_cart") {
        assert.equal(effect, "PARTNER_SIMULATION");
      } else if (requires) {
        assert.equal(effect, "PARTNER_SIMULATION");
        assert.equal(requires, operations[2]);
      } else {
        assert.equal(effect, "READ_ONLY");
        const result = await sandbox.pairedAgent(id).lookup(id, route[2]);
        assert.equal(result.operation, capability.operation);
      }
    }
    const unauthenticated = await fetch(sandbox.origin + `/agents/${id}/capabilities`);
    assert.equal(unauthenticated.status, 401);
    assert.equal(unauthenticated.headers.get("cache-control"), "no-store");
  }
  await assert.rejects(sandbox.pairedAgent("automaker").discover("shop"), /403/);
  await assert.rejects(sandbox.pairedAgent("supplier").discover("retailer"), /403/);
  assert.equal((await fetch(sandbox.origin + "/agents/retailer/capabilities", { method: "POST" })).status, 404);
});

test("rotating and revoking every paired agent leaves its embed and other pairings available", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const ids = ["automaker", "supplier", "retailer", "shop"];
  for (const id of ids) {
    const former = sandbox.pairedAgent(id);
    const neighbor = sandbox.pairedAgent(ids.find(candidate => candidate !== id));
    const expected = await former.discover();
    const embed = () => fetch(sandbox.origin + `/embed/${id}/lookup`, { method: "POST", headers: { Origin: sandbox.origin } });
    if (id === "retailer" || id === "shop") await former.lookup(id, "handoff");

    sandbox.pairings.rotateAgent(id);
    await assert.rejects(former.discover(), /401/);
    await assert.rejects(former.lookup(), /401/);
    const replacement = sandbox.pairedAgent(id);
    assert.deepEqual(await replacement.discover(), expected);
    if (id === "retailer" || id === "shop") {
      await assert.rejects(replacement.lookup(id, "confirm"), /409/);
      await replacement.lookup(id, "handoff");
      assert.equal((await replacement.lookup(id, "confirm")).data.status, "SIMULATED_CONFIRMED");
    }
    assert.equal((await embed()).status, 200);

    sandbox.pairings.revokeAgent(id);
    sandbox.pairings.revokeAgent(id);
    await assert.rejects(replacement.discover(), /401/);
    await assert.rejects(sandbox.pairedAgent(id).lookup(), /401/);
    assert.equal((await embed()).status, 200);
    assert.equal((await neighbor.discover()).version, 1);
    sandbox.pairings.rotateAgent(id);
    assert.equal((await sandbox.pairedAgent(id).lookup()).client, id);
  }
});

test("each separate partner origin is authorized to frame only its own embed", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const { origin, partnerOrigins } = sandbox;
  assert.equal(new Set([origin, ...Object.values(partnerOrigins)]).size, 5);
  for (const [id, partner] of Object.entries(partnerOrigins)) {
    const site = await fetch(partner);
    assert.equal(site.status, 200);
    const siteBody = await site.text();
    assert.ok(siteBody.includes(`src="${origin}/embed/${id}/chat"`));
    assert.ok(siteBody.includes(`href="${origin}/sites/${id}"`));
    assert.doesNotMatch(siteBody, /scd_test\./);
    const embed = await fetch(origin + `/embed/${id}`);
    const policy = embed.headers.get("content-security-policy");
    assert.equal(policy.split("; ").find(value => value.startsWith("frame-ancestors ")), `frame-ancestors 'self' ${partner}`);
    assert.equal((await fetch(partner + `/agents/${id}/capabilities`)).status, 404);
    const path = origin + `/embed/${id}/lookup`;
    const directPost = await fetch(path, { method: "POST", headers: { Origin: partner } });
    assert.equal(directPost.status, 403);
    const iframePost = await fetch(path, { method: "POST", headers: { Origin: origin } });
    assert.equal(iframePost.status, 200);
    assert.equal((await sandbox.pairedAgent(id).lookup()).client, id);
  }
});

test("a blank sandbox provisions only the mock client explicitly onboarded", async t => {
  const sandbox = await startSandbox(0, { blank: true });
  t.after(sandbox.close);
  const { origin, partnerOrigins, onboarding } = sandbox;
  for (const [id, partner] of Object.entries(partnerOrigins)) {
    assert.match(await (await fetch(partner)).text(), /Waiting for sandbox onboarding/);
    assert.equal((await fetch(`${origin}/embed/${id}`)).status, 404);
    assert.equal((await fetch(`${origin}/agents/${id}/capabilities`)).status, 404);
    assert.throws(() => sandbox.pairings.rotateAgent(id), /not onboarded/);
    assert.throws(() => onboarding.register(id, origin), /Origin does not match/);

    const { agentAuthorization, discoveryUrl, embedUrl } = onboarding.register(id, partner);
    assert.match(agentAuthorization, /^Bearer scd_test\./);
    assert.throws(() => onboarding.register(id, partner), /already onboarded/);
    const hostPage = await (await fetch(partner)).text();
    assert.ok(hostPage.includes(`src="${embedUrl}"`));
    assert.ok(!hostPage.includes(agentAuthorization));
    const manifest = await fetch(discoveryUrl, { headers: { Authorization: agentAuthorization } });
    assert.equal(manifest.status, 200);
    assert.equal((await manifest.json()).client, id);
    assert.equal((await fetch(discoveryUrl)).status, 401);
    const embedded = await fetch(`${origin}/embed/${id}/lookup`, { method: "POST", headers: { Origin: origin } });
    const agent = await fetch(`${origin}/agents/${id}/lookup`, { method: "POST", headers: { Authorization: agentAuthorization } });
    assert.equal(embedded.status, 200);
    assert.equal(agent.status, 200);
    assert.equal((await agent.json()).client, id);
  }
});

test("separate partner feeds change decisions and stale confirmations fail closed", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const { origin, partnerOrigins, feeds } = sandbox;
  const post = (id, action) => fetch(`${origin}/embed/${id}/lookup${action ? "/" + action : ""}`,
    { method: "POST", headers: { Origin: origin } });
  for (const partner of Object.values(partnerOrigins)) {
    assert.equal((await fetch(partner + "/feed")).status, 401);
  }

  await feeds.select("automaker", "incomplete");
  const vin = await sandbox.pairedAgent("automaker").lookup();
  assert.equal(vin.data.status, "CONFIGURATION_INCOMPLETE");
  assert.deepEqual(vin.data.missing, ["trim", "engine", "transmission", "drivetrain"]);
  assert.equal(vin.data.currentInstalledEquipment, "UNKNOWN");
  assert.match(await (await post("automaker")).text(), /CONFIGURATION_INCOMPLETE/);

  await feeds.select("supplier", "incompatible");
  assert.equal((await sandbox.pairedAgent("supplier").lookup()).data.status, "INCOMPATIBLE");
  assert.match(await (await post("supplier")).text(), /INCOMPATIBLE/);

  for (const [id, scenario] of [["retailer", "soldOut"], ["shop", "taken"]]) {
    const agent = sandbox.pairedAgent(id);
    assert.equal((await post(id, "handoff")).status, 200);
    await agent.lookup(id, "handoff");
    await feeds.select(id, scenario);
    const blocked = await post(id, "confirm");
    assert.equal(blocked.status, 409);
    assert.deepEqual(await blocked.json(), { error: "PREVIEW_UNAVAILABLE" });
    await assert.rejects(agent.lookup(id, "confirm"), /409/);
    await feeds.select(id, "nominal");
    const retry = await post(id, "confirm");
    assert.deepEqual(await retry.json(), { error: "PREVIEW_REQUIRED" });
    await assert.rejects(agent.lookup(id, "confirm"), /409/);
    await agent.lookup(id, "handoff");
    assert.equal((await agent.lookup(id, "confirm")).data.status, "SIMULATED_CONFIRMED");
  }
});

test("automaker changes persist in its own demo database and both surfaces read the new revision", async t => {
  const directory = await mkdtemp(join(tmpdir(), "scd-automaker-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const db = join(directory, "client.sqlite");
  const sqlite = promisify(execFile);
  async function verify(sandbox, revision, transmission) {
    const paired = await sandbox.pairedAgent("automaker").lookup();
    assert.equal(paired.data.status, "RESOLVED");
    assert.equal(paired.data.buildRevision, revision);
    assert.equal(paired.data.factory.transmission, transmission);
    assert.equal(paired.data.factory.source, "MOCK_AUTOMAKER");
    assert.equal(paired.data.currentInstalledEquipment, "UNKNOWN");
    const embedded = await fetch(sandbox.origin + "/embed/automaker/lookup",
      { method: "POST", headers: { Origin: sandbox.origin } });
    assert.equal(embedded.status, 200);
    const json = (await embedded.text()).match(/<pre aria-label="Result">([^<]+)<\/pre>/)?.[1];
    assert.deepEqual(JSON.parse(json.replaceAll("&quot;", '"')), paired);
  }
  const first = await startSandbox(0, { automakerDatabasePath: db });
  try {
    await verify(first, 1, "6-speed manual");
    await sqlite("sqlite3", [db, "UPDATE factory_build SET transmission = '8-speed automatic', revision = 2;"]);
    await verify(first, 2, "8-speed automatic");
  } finally {
    await first.close();
  }
  const restarted = await startSandbox(0, { automakerDatabasePath: db });
  try {
    await verify(restarted, 2, "8-speed automatic");
    await restarted.feeds.select("automaker", "nominal");
    await verify(restarted, 3, "6-speed manual");
    const { stdout } = await sqlite("sqlite3", [db, "SELECT count(*), revision FROM factory_build;"]);
    assert.equal(stdout.trim(), "1|3");
  } finally {
    await restarted.close();
  }
});

test("supplier fitment and supersession reflect client-side evidence across restart", async t => {
  const directory = await mkdtemp(join(tmpdir(), "scd-supplier-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const db = join(directory, "supplier.sqlite");
  const sqlite = promisify(execFile);
  async function verify(sandbox, workflow, status) {
    const paired = await sandbox.pairedAgent("supplier").lookup("supplier", workflow);
    assert.equal(paired.data.status, status);
    const suffix = workflow === "lookup" ? "" : "/" + workflow;
    const embedded = await fetch(sandbox.origin + "/embed/supplier/lookup" + suffix,
      { method: "POST", headers: { Origin: sandbox.origin } });
    assert.equal(embedded.status, 200);
    const json = (await embedded.text()).match(/<pre aria-label="Result">([^<]+)<\/pre>/)?.[1];
    assert.deepEqual(JSON.parse(json.replaceAll("&quot;", '"')), paired);
    return paired.data;
  }
  const first = await startSandbox(0, { supplierDatabasePath: db });
  try {
    await verify(first, "lookup", "VERIFIED_DIRECT_FIT");
    assert.equal((await verify(first, "followup", "CONDITIONAL_FIT")).prerequisites[0].status, "UNRESOLVED");
    assert.equal((await verify(first, "handoff", "POTENTIAL_CANDIDATE")).partId, "sample-successor-kit");
    await sqlite("sqlite3", [db, "UPDATE fitment_source SET status = 'WITHDRAWN';"]);
    assert.deepEqual((await verify(first, "lookup", "UNKNOWN")).evidence, []);
    await verify(first, "handoff", "UNKNOWN");
  } finally {
    await first.close();
  }
  const restarted = await startSandbox(0, { supplierDatabasePath: db });
  try {
    await verify(restarted, "lookup", "UNKNOWN");
    await restarted.feeds.select("supplier", "incompatible");
    await verify(restarted, "lookup", "INCOMPATIBLE");
    await restarted.feeds.select("supplier", "nominal");
    await verify(restarted, "lookup", "VERIFIED_DIRECT_FIT");
    const { stdout } = await sqlite("sqlite3", [db, "SELECT count(*) FROM part_application;"]);
    assert.equal(stdout.trim(), "2");
  } finally {
    await restarted.close();
  }
});

test("retailer owns catalog, live quote checks and one durable order across both surfaces", async t => {
  const directory = await mkdtemp(join(tmpdir(), "scd-retailer-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const db = join(directory, "retailer.sqlite");
  const sqlite = promisify(execFile);
  const sql = async statement => (await sqlite("sqlite3", ["-batch", "-bail", db, statement])).stdout.trim();
  let receipt;
  const first = await startSandbox(0, { retailerDatabasePath: db });
  try {
    assert.equal((await fetch(first.partnerOrigins.retailer + "/simulated-order", { method: "POST" })).status, 401);
    const post = action => fetch(first.origin + "/embed/retailer/lookup/" + action,
      { method: "POST", headers: { Origin: first.origin } });
    const agent = first.pairedAgent("retailer");
    await sql("UPDATE retailer_product SET name = 'Retailer-specific pad kit';");
    assert.equal((await agent.lookup()).data.items[0].name, "Retailer-specific pad kit");
    assert.equal((await agent.lookup("retailer", "handoff")).data.quote.unitPriceMinor, 7200);
    assert.equal((await post("handoff")).status, 200);
    await sql("UPDATE retailer_stock SET amount_minor = 7900 WHERE evidence_id = 'sample-stock-record';");
    assert.equal((await post("confirm")).status, 409);
    await assert.rejects(agent.lookup("retailer", "confirm"), /409/);
    assert.equal(await sql("SELECT count(*) FROM simulated_order;"), "0");
    assert.equal(await sql("SELECT available FROM retailer_stock WHERE evidence_id = 'sample-stock-record';"), "2");

    assert.equal((await agent.lookup("retailer", "handoff")).data.quote.unitPriceMinor, 7900);
    assert.equal((await post("handoff")).status, 200);
    const [purchase, embedded] = await Promise.all([agent.lookup("retailer", "confirm"), post("confirm")]);
    receipt = purchase.data.receiptId;
    assert.equal(embedded.status, 200);
    assert.match(await embedded.text(), new RegExp(receipt));
    assert.equal(purchase.data.preview.quote.unitPriceMinor, 7900);
    assert.equal(await sql("SELECT count(*) FROM simulated_order;"), "1");
    assert.equal(await sql("SELECT available FROM retailer_stock WHERE evidence_id = 'sample-stock-record';"), "1");
  } finally {
    await first.close();
  }
  const restarted = await startSandbox(0, { retailerDatabasePath: db });
  try {
    const agent = restarted.pairedAgent("retailer");
    await agent.lookup("retailer", "handoff");
    assert.equal((await agent.lookup("retailer", "confirm")).data.receiptId, receipt);
    assert.equal(await sql("SELECT count(*) FROM simulated_order;"), "1");
    assert.equal(await sql("SELECT available FROM retailer_stock WHERE evidence_id = 'sample-stock-record';"), "1");
  } finally {
    await restarted.close();
  }
});

test("shop rechecks confirmation and availability and persists one booking across both surfaces", async t => {
  const directory = await mkdtemp(join(tmpdir(), "scd-shop-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const db = join(directory, "shop.sqlite");
  const sqlite = promisify(execFile);
  const sql = async statement => (await sqlite("sqlite3", ["-batch", "-bail", db, statement])).stdout.trim();
  let receipt;
  const first = await startSandbox(0, { shopDatabasePath: db });
  try {
    assert.equal((await fetch(first.partnerOrigins.shop + "/simulated-booking", { method: "POST" })).status, 401);
    const agent = first.pairedAgent("shop");
    const post = action => fetch(first.origin + "/embed/shop/lookup/" + action,
      { method: "POST", headers: { Origin: first.origin } });
    await sql("UPDATE shop_service SET maintenance = json_set(maintenance, '$.intervalMiles', 10000) WHERE id = 'sample-oil-service';");
    assert.equal((await agent.lookup()).data.status, "UPCOMING");
    const resolved = await agent.lookup("shop", "followup");
    assert.equal(resolved.data.status, "RESOLVED");
    assert.equal(resolved.data.requirements[0].itemId, "sample-pad-kit");

    await agent.lookup("shop", "handoff");
    await post("handoff");
    await sql("UPDATE shop_confirmation SET evidence = json_set(evidence, '$.status', 'WITHDRAWN');");
    assert.equal((await post("confirm")).status, 409);
    await assert.rejects(agent.lookup("shop", "confirm"), /409/);
    assert.equal((await agent.lookup("shop", "handoff")).data.status, "AVAILABILITY_UNRESOLVED");
    assert.equal(await sql("SELECT count(*) FROM simulated_booking;"), "0");

    await sql("UPDATE shop_confirmation SET evidence = json_set(evidence, '$.status', 'CONFIRMED');");
    const preview = await agent.lookup("shop", "handoff");
    assert.equal(preview.data.options.length, 1);
    await post("handoff");
    const [booking, embedded] = await Promise.all([agent.lookup("shop", "confirm"), post("confirm")]);
    receipt = booking.data.receiptId;
    assert.equal(embedded.status, 200);
    assert.match(await embedded.text(), new RegExp(receipt));
    assert.equal(await sql("SELECT count(*) FROM simulated_booking;"), "1");
    assert.equal(await sql("SELECT shop, available FROM appointment_slot JOIN simulated_booking ON slot_id = id;"),
      "West Lane Garage|0");
  } finally {
    await first.close();
  }
  const restarted = await startSandbox(0, { shopDatabasePath: db });
  try {
    const agent = restarted.pairedAgent("shop");
    await agent.lookup("shop", "handoff");
    assert.equal((await agent.lookup("shop", "confirm")).data.receiptId, receipt);
    assert.equal(await sql("SELECT count(*) FROM simulated_booking;"), "1");
  } finally {
    await restarted.close();
  }
});

test("four isolated client databases preserve corrections, withdrawals and receipts together", async t => {
  const directory = await mkdtemp(join(tmpdir(), "scd-four-clients-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const paths = Object.fromEntries(["automaker", "supplier", "retailer", "shop"].map(id =>
    [`${id}DatabasePath`, join(directory, `${id}.sqlite`)]));
  const sqlite = promisify(execFile);
  const query = async (client, statement) => (await sqlite("sqlite3",
    ["-batch", "-bail", paths[`${client}DatabasePath`], statement])).stdout.trim();

  async function compareSurfaces(sandbox, id, workflow = "lookup") {
    const suffix = workflow === "lookup" ? "" : "/" + workflow;
    const response = await fetch(sandbox.origin + `/embed/${id}/lookup${suffix}`,
      { method: "POST", headers: { Origin: sandbox.origin } });
    assert.equal(response.status, 200);
    const serialized = (await response.text()).match(/<pre aria-label="Result">([^<]+)<\/pre>/)?.[1];
    const result = await sandbox.pairedAgent(id).lookup(id, workflow);
    assert.equal(result.inferenceCalls, 0);
    assert.deepEqual(JSON.parse(serialized.replaceAll("&quot;", '"').replaceAll("&amp;", "&")), result);
    return result.data;
  }

  const first = await startSandbox(0, { ...paths, blank: true });
  let order, booking;
  try {
    for (const [id, origin] of Object.entries(first.partnerOrigins)) first.onboarding.register(id, origin);
    assert.equal((await compareSurfaces(first, "automaker")).status, "RESOLVED");
    assert.equal((await compareSurfaces(first, "supplier")).status, "VERIFIED_DIRECT_FIT");
    await compareSurfaces(first, "retailer", "handoff");
    order = await compareSurfaces(first, "retailer", "confirm");
    await compareSurfaces(first, "shop", "handoff");
    booking = await compareSurfaces(first, "shop", "confirm");
    await first.feeds.select("automaker", "incomplete");
    await query("supplier", "UPDATE fitment_source SET status = 'WITHDRAWN';");
  } finally {
    await first.close();
  }
  const restarted = await startSandbox(0, { ...paths, blank: true });
  try {
    for (const [id, origin] of Object.entries(restarted.partnerOrigins)) restarted.onboarding.register(id, origin);
    assert.equal((await compareSurfaces(restarted, "automaker")).status, "CONFIGURATION_INCOMPLETE");
    assert.equal((await compareSurfaces(restarted, "supplier")).status, "UNKNOWN");
    await compareSurfaces(restarted, "retailer", "handoff");
    assert.deepEqual(await compareSurfaces(restarted, "retailer", "confirm"), order);
    await compareSurfaces(restarted, "shop", "handoff");
    assert.deepEqual(await compareSurfaces(restarted, "shop", "confirm"), booking);
  } finally {
    await restarted.close();
  }

  assert.equal(await query("automaker", "SELECT revision FROM factory_build;"), "2");
  assert.equal(await query("supplier", "SELECT status FROM fitment_source;"), "WITHDRAWN");
  assert.equal(await query("retailer", "SELECT count(*) FROM simulated_order;"), "1");
  assert.equal(await query("shop", "SELECT count(*) FROM simulated_booking;"), "1");
  assert.equal(await query("retailer", "SELECT available FROM retailer_stock WHERE evidence_id = 'sample-stock-record';"), "1");
  assert.equal(await query("shop", "SELECT available FROM appointment_slot JOIN simulated_booking ON slot_id = id;"), "0");
  const ownerTables = {
    automaker: ["demo_fleet", "factory_build", "lifetime_service"],
    supplier: ["catalog_part", "fitment_source", "part_application"],
    retailer: ["demo_cart", "retailer_fitment_catalog", "retailer_product", "retailer_stock", "retailer_vehicle", "simulated_order"],
    shop: ["appointment_slot", "shop_confirmation", "shop_job", "shop_service", "simulated_booking"],
  };
  for (const [id, expected] of Object.entries(ownerTables)) {
    const tables = await query(id, "SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name;");
    assert.deepEqual(tables.split("\n"), expected);
  }
});

test("SupercarDash delegates a bounded read task to each client agent from both surfaces", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const expected = {
    automaker: ["PROPOSE_FACTORY_BUILD", "transmission", "6-speed manual", "incomplete"],
    supplier: ["PROPOSE_PART_APPLICATION", "assertionId", "sample-direct", "incompatible"],
    retailer: ["PROPOSE_STOCKED_OFFER", "unitPriceMinor", 7200, "soldOut"],
    shop: ["PROPOSE_APPOINTMENT_SLOT", "shop", "West Lane Garage", "taken"],
  };
  for (const [id, [task, field, value, scenario]] of Object.entries(expected)) {
    const agent = sandbox.pairedAgent(id);
    const post = () => fetch(sandbox.origin + `/embed/${id}/lookup/delegate`,
      { method: "POST", headers: { Origin: sandbox.origin } });
    const result = await agent.lookup(id, "delegate");
    assert.equal(result.operation, "delegate_client_task");
    assert.equal(result.inferenceCalls, 0);
    assert.equal(result.data.task, task);
    assert.equal(result.data.status, "VERIFIED_PROPOSAL");
    assert.equal(result.data.proposal[field], value);
    const response = await post();
    assert.equal(response.status, 200);
    const json = (await response.text()).match(/<pre aria-label="Result">([^<]+)<\/pre>/)?.[1];
    assert.deepEqual(JSON.parse(json.replaceAll("&quot;", '"')), result);
    if (id === "retailer" || id === "shop") await assert.rejects(agent.lookup(id, "confirm"), /409/);

    await sandbox.feeds.select(id, scenario);
    const limited = await agent.lookup(id, "delegate");
    assert.equal(limited.data.status, "NO_VERIFIED_PROPOSAL");
    assert.ok(!Object.hasOwn(limited.data, "proposal"));
    assert.match(await (await post()).text(), /NO_VERIFIED_PROPOSAL/);
  }
  await assert.rejects(sandbox.pairedAgent("retailer").lookup("shop", "delegate"), /403/);
  assert.equal((await fetch(sandbox.origin + "/agents/shop/lookup/delegate", { method: "POST" })).status, 401);
});

test("the outbound verifier withholds unsupported or expanded client proposals", () => {
  const reference = { status: "BOOKING_PREVIEW", jobId: "sample-pad-service",
    options: [{ shop: "West Lane Garage", startsAt: "2026-12-17T15:00:00Z" }] };
  const proposed = { jobId: reference.jobId, ...reference.options[0] };
  assert.equal(verifyPartnerProposal("shop", proposed, reference).status, "VERIFIED_PROPOSAL");
  for (const candidate of [{ ...proposed, startsAt: "2026-12-17T17:00:00Z" }, { ...proposed, action: "BOOK" }]) {
    assert.deepEqual(verifyPartnerProposal("shop", candidate, reference),
      { status: "PROPOSAL_WITHHELD", reason: "EVIDENCE_MISMATCH" });
  }
  assert.equal(verifyPartnerProposal("shop", proposed, { status: "AVAILABILITY_UNRESOLVED" }).status, "PROPOSAL_WITHHELD");
});

test("mock client workspaces show the right data and reflect client-side actions", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const { origin, partnerOrigins } = sandbox;
  const page = async id => {
    const response = await fetch(partnerOrigins[id]);
    assert.equal(response.status, 200);
    return response.text();
  };

  const fleet = await page("automaker");
  for (const label of ["Dealer &amp; Manufacturer", "Fleet health", "Service due", "Due soon", "On track",
    "Lifetime service records", "0 of 3 sample records imported"]) assert.ok(fleet.includes(label), label);
  const archive = partnerOrigins.automaker + "/import-lifetime";
  assert.equal((await fetch(archive, { method: "POST", headers: { Origin: origin } })).status, 403);
  for (let round = 0; round < 2; round++) {
    const result = await fetch(archive, { method: "POST", headers: { Origin: partnerOrigins.automaker } });
    assert.equal(result.status, 200);
    assert.match(await result.text(), /3 of 3 sample records imported/);
  }

  assert.match(await page("supplier"), /Verified direct fit/);
  assert.match(await page("supplier"), /Successor kit is a candidate/);
  await sandbox.feeds.select("supplier", "incompatible");
  assert.match(await page("supplier"), /Incompatible/);

  const retailer = sandbox.pairedAgent("retailer");
  assert.match(await page("retailer"), /Cart is empty/);
  assert.equal((await fetch(partnerOrigins.retailer + "/cart", { method: "POST" })).status, 401);
  const cart = await retailer.lookup("retailer", "cart");
  assert.equal(cart.data.status, "CART_READY");
  assert.equal(cart.data.item.quantity, 1);
  assert.match(await page("retailer"), /1 × Front brake pad kit/);
  await assert.rejects(retailer.lookup("retailer", "confirm"), /409/);
  await retailer.lookup("retailer", "handoff");
  await retailer.lookup("retailer", "confirm");
  assert.match(await page("retailer"), /Simulated order confirmed/);

  assert.match(await page("shop"), /Repair report/);
  assert.match(await page("shop"), /sample-pad-kit/);
  assert.match(await page("shop"), /Slot available/);
  const shop = sandbox.pairedAgent("shop");
  await shop.lookup("shop", "handoff");
  await shop.lookup("shop", "confirm");
  assert.match(await page("shop"), /Simulated appointment confirmed/);
});

test("floating chat conversations clarify and complete the four client tasks", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const { origin, partnerOrigins } = sandbox;
  function chat(client) {
    let conversation, turn;
    return async message => {
      const form = new URLSearchParams({ message });
      if (conversation) {
        form.set("conversation", conversation);
        form.set("turn", turn);
      }
      const response = await fetch(`${origin}/embed/${client}/chat`, { method: "POST", headers: { Origin: origin }, body: form });
      assert.equal(response.status, 200);
      const html = await response.text();
      conversation = html.match(/name="conversation" value="([^"]+)"/)?.[1];
      turn = html.match(/name="turn" value="([^"]+)"/)?.[1];
      return html;
    };
  }

  for (const [client, url] of Object.entries(partnerOrigins)) {
    const site = await (await fetch(url)).text();
    assert.match(site, /<header>/);
    assert.match(site, /<aside/);
    assert.doesNotMatch(site.match(/<footer>[\s\S]*?<\/footer>/)?.[0] ?? "", /<iframe/);
    assert.match(site, /class="chat-launch" popovertarget="agent-tools" popovertargetaction="show"/);
    assert.match(site, /class="chat-panel" popover="auto" role="dialog"/);
    assert.match(site, /popovertargetaction="hide">Close chat/);
    assert.ok(site.includes(`src="${origin}/embed/${client}/chat"`));
  }

  const fleet = chat("automaker");
  assert.match(await fleet("Which service is due?"), /Which fleet unit should I check/);
  assert.match(await fleet("DM-101"), /Engine oil and filter, 1,000 miles overdue/);

  const supplier = chat("supplier");
  assert.match(await supplier("Do these brake pads fit?"), /Which application/);
  assert.match(await supplier("sample-pad-kit"), /Which vehicle/);
  assert.match(await supplier("Touring Sport"), /configuration revision 2/);

  const retailer = chat("retailer");
  assert.match(await retailer("I need front brake pads"), /Which VIN should I check/);
  assert.match(await retailer("TESTV1N0000000001"), /How many sets/);
  assert.match(await retailer("two sets"), /This demo can add one set/);
  assert.match(await retailer("one set"), /available at \$72\.00/);
  assert.match(await (await fetch(partnerOrigins.retailer)).text(), /Cart is empty/);
  assert.match(await retailer("add to cart"), /I added one front brake pad kit/);
  assert.match(await (await fetch(partnerOrigins.retailer)).text(), /1 × Front brake pad kit/);

  const shop = chat("shop");
  assert.match(await shop("I need an appointment for brake work"), /What is the confirmed job reference/);
  assert.match(await shop("sample-pad-service"), /1 set of sample-pad-kit.*West Lane Garage has a slot/);
  assert.match(await chat("shop")("confirm booking"), /How|What do you need|confirmed job reference/);
  assert.match(await (await fetch(partnerOrigins.shop)).text(), /Slot available/);
  assert.match(await shop("yes"), /Reply “confirm booking”/);
  assert.match(await shop("confirm booking"), /The simulated booking is confirmed/);
  assert.match(await (await fetch(partnerOrigins.shop)).text(), /Simulated appointment confirmed/);
});

test("conversation approval is isolated and current availability is required", async t => {
  const sandbox = await startSandbox();
  t.after(sandbox.close);
  const { origin, partnerOrigins } = sandbox;
  const send = (client, body, requestOrigin = origin) => fetch(`${origin}/embed/${client}/chat`,
    { method: "POST", headers: { Origin: requestOrigin }, body: new URLSearchParams(body) });
  assert.equal((await send("shop", { message: "sample-pad-service" }, partnerOrigins.shop)).status, 403);
  const offer = await (await send("shop", { message: "Book sample-pad-service" })).text();
  const conversation = offer.match(/name="conversation" value="([^"]+)"/)?.[1];
  const turn = offer.match(/name="turn" value="([^"]+)"/)?.[1];
  assert.ok(conversation && turn);
  assert.equal((await send("retailer", { conversation, turn, message: "add to cart" })).status, 409);
  const oldSurface = await fetch(origin + "/embed/shop/lookup/confirm", { method: "POST", headers: { Origin: origin } });
  assert.equal(oldSurface.status, 409);
  await sandbox.feeds.select("shop", "taken");
  const blocked = await send("shop", { conversation, turn, message: "confirm booking" });
  assert.match(await blocked.text(), /couldn’t confirm that slot/);
  assert.equal((await send("shop", { conversation, turn, message: "confirm booking" })).status, 409);
  assert.match(await (await fetch(partnerOrigins.shop)).text(), /No eligible slot available/);
});

test("paired agents receive the same rich product and explicit actions as the embed", async t => {
  const sandbox = await startSandbox(0, { blank: true });
  t.after(sandbox.close);
  const { agentAuthorization } = sandbox.onboarding.register("retailer", sandbox.partnerOrigins.retailer);
  const endpoint = sandbox.origin + "/agents/retailer/chat";
  const headers = { Authorization: agentAuthorization };
  assert.equal((await fetch(endpoint)).status, 401);
  const greeting = await (await fetch(endpoint, { headers })).json();
  assert.equal(greeting.reply.actions[0].label, "Check pad kit and stock");
  const submit = async (action, prior) => {
    const form = new URLSearchParams({ action });
    if (prior) {
      form.set("conversation", prior.conversation);
      form.set("turn", String(prior.turn));
    }
    const response = await fetch(endpoint, { method: "POST", headers, body: form });
    assert.equal(response.status, 200);
    return response.json();
  };
  const vin = await submit(greeting.reply.actions[0].message);
  const quantity = await submit(vin.reply.actions[0].message, vin);
  const quote = await submit(quantity.reply.actions[0].message, quantity);
  assert.equal(quote.reply.cards[0].title, "Front brake pad kit");
  assert.deepEqual(quote.reply.actions.map(action => action.label), ["Add to cart", "Cancel"]);
  const cancelled = await submit(quote.reply.actions[1].message, quote);
  assert.match(cancelled.reply.text, /left the cart as it was/);
  assert.deepEqual(cancelled.reply.actions, []);
});

test("the retailer conversation requires a reviewed VIN binding and rechecks configuration and stock at approval", async t => {
  const dir = await mkdtemp(join(tmpdir(), "scd-retailer-vin-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const database = join(dir, "retailer.db");
  const sandbox = await startSandbox(0, { blank: true, retailerDatabasePath: database });
  t.after(sandbox.close);
  const pairing = sandbox.onboarding.register("retailer", sandbox.partnerOrigins.retailer);
  const headers = { Authorization: pairing.agentAuthorization };
  const endpoint = sandbox.origin + "/agents/retailer/chat";
  const sql = async statement => (await promisify(execFile)("sqlite3", [database, statement])).stdout.trim();
  const sampleVin = "TESTV1N0000000001";
  const submit = async (message, prior) => {
    const response = await fetch(endpoint, { method: "POST", headers, body: new URLSearchParams({
      message, ...(prior ? { conversation: prior.conversation, turn: String(prior.turn) } : {}),
    }) });
    assert.equal(response.status, 200);
    return response.json();
  };
  const start = () => submit("I need front brake pads");
  const resolve = async () => submit(sampleVin, await start());
  const quote = async () => submit("one set", await resolve());
  const empty = async () => assert.equal(await sql("SELECT count(*) FROM demo_cart"), "0");

  const noVin = await submit("It is a Touring Sport", await start());
  assert.deepEqual(noVin.reply.tools, []);
  assert.match(noVin.reply.text, /Which VIN/);
  const unknown = await submit("TESTV1N0000000099", noVin);
  assert.equal(unknown.reply.tools[0].status, "VIN_NOT_FOUND");
  assert.match(unknown.reply.text, /couldn’t find that VIN/);
  await empty();

  await sql("UPDATE retailer_vehicle SET record = json_set(record, '$.configuration.installed[0].status', 'DISPUTED')");
  const disputed = await resolve();
  assert.equal(disputed.reply.tools[0].status, "INSTALLED_CONFIGURATION_REQUIRED");
  assert.match(disputed.reply.text, /reviewed front caliper/);
  await empty();

  await sql("UPDATE retailer_vehicle SET record = json_set(record, '$.configuration.installed[0].status', 'REVIEWED', '$.configuration.installed[0].part.catalogId', 'different-caliper')");
  const incompatible = await quote();
  assert.equal(incompatible.reply.tools[0].status, "INCOMPATIBLE");
  assert.deepEqual(incompatible.reply.actions, []);
  await empty();

  await sql("UPDATE retailer_vehicle SET record = json_set(record, '$.configuration.installed[0].part.catalogId', 'sample-caliper')");
  const beforeWithdrawal = await quote();
  assert.equal(beforeWithdrawal.reply.tools[0].status, "INTERNAL_DRAFT");
  await empty();
  await sql("UPDATE retailer_fitment_catalog SET record = json_set(record, '$.sources[0].status', 'WITHDRAWN')");
  const withdrawn = await submit("add to cart", beforeWithdrawal);
  assert.equal(withdrawn.reply.tools[0].status, "CART_UNAVAILABLE");
  await empty();

  await sql("UPDATE retailer_fitment_catalog SET record = json_set(record, '$.sources[0].status', 'PUBLISHED')");
  const beforeStockChange = await quote();
  await sandbox.feeds.select("retailer", "soldOut");
  const soldOut = await submit("add to cart", beforeStockChange);
  assert.equal(soldOut.reply.tools[0].status, "CART_UNAVAILABLE");
  await empty();

  await sandbox.feeds.select("retailer", "nominal");
  const beforeRevision = await quote();
  await sql("UPDATE retailer_vehicle SET record = json_set(record, '$.configuration.revision', 3)");
  const changed = await submit("add to cart", beforeRevision);
  assert.equal(changed.reply.tools[0].status, "CART_UNAVAILABLE");
  await empty();
});
