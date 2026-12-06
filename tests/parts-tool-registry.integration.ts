// node --conditions=react-server --import tsx --test tests/parts-tool-registry.integration.ts
import assert from "node:assert/strict";
import test from "node:test";
import { retrievePartsToolEvidence } from "@/lib/enterprise/recovery-parts-evidence";
import { interpretRecoveryRequest, RecoveryAgentProviderError, type RecoveryToolRequest } from "@/lib/enterprise/recovery-agent-provider";
import { validRecoveryToolPlan } from "@/modules/demand-recovery/domain/agent-interpretation";

const vehicle = { externalId: "enquiry", make: "Honda", model: "Civic", year: 2020 };
const args = { requestedComponent: "engine air filter", position: null, currentConfiguration: null, quantity: 1, qualifiers: [] };
const app = { kind: "APPLICATION", component: "engine air filter", ...vehicle, externalId: "app", evidenceReference: "source-app", productReference: "F-1", yearStart: 2019 };
const stock = { kind: "INVENTORY", productReference: "F-1", externalId: "stock", availableQuantity: 3 };
const source = { version: 1, records: [app, stock, { ...app, yearStart: 2021, productReference: "F-2" }, { ...stock, productReference: "F-2" }] };

test("selected parts reads respect prerequisites, role-independent projections and the known vehicle year", async () => {
  async function run(toolPlan: RecoveryToolRequest["toolPlan"]) {
    return retrievePartsToolEvidence(source, vehicle, { ...args, toolPlan }, false);
  }
  const stockOnly = await run(["CHECK_INVENTORY"]);
  assert.deepEqual(stockOnly.records, [stock]);
  assert.deepEqual(stockOnly.receipts, [{ tool: "CHECK_INVENTORY", version: 1, status: "MATCHED", matchedRecords: 1, returnedRecords: 1 }]);
  const application = await run(["CHECK_APPLICATION"]);
  assert.deepEqual(application.evidenceReferences, ["source-app"]);
  assert.equal(application.records.length, 1);
  assert.equal(application.records[0].availableQuantity, undefined);
  const identity = await run(["RESOLVE_VEHICLE"]);
  assert.deepEqual(identity.records, [vehicle]);
  const missing = await retrievePartsToolEvidence(source, {}, { ...args, toolPlan: ["CHECK_APPLICATION", "CHECK_INVENTORY"] }, false);
  assert.deepEqual(missing.records, []);
  assert.deepEqual(missing.receipts.map((r) => r.status), ["MISSING_PREREQUISITE", "MISSING_PREREQUISITE"]);
  const unsupported = await retrievePartsToolEvidence(source, vehicle, { ...args, requestedComponent: "unlisted part", toolPlan: ["CHECK_APPLICATION", "CHECK_INVENTORY"] }, false);
  assert.deepEqual(unsupported.receipts.map((r) => r.status), ["NO_MATCH", "MISSING_PREREQUISITE"]);
});

test("parts tools reject duplicate, unknown and over-budget plans", () => {
  for (const plan of [[], ["CHECK_INVENTORY", "CHECK_INVENTORY"], ["toString"], ["ORDER_PART"]]) assert.equal(validRecoveryToolPlan(plan), false);
  assert.equal(validRecoveryToolPlan(["CHECK_APPLICATION", "CHECK_INVENTORY"], 1), false);
});


test("provider argument validation rejects duplicate steps and unrecognized fields before the evidence read", async (t) => {
  const previous = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "local-transport-fixture";
  t.after(() => { if (previous === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previous; });
  let response: object = {};
  const transport = t.mock.method(globalThis, "fetch", async () => Response.json({
    usage: { prompt_tokens: 60, completion_tokens: 20, total_tokens: 80 },
    choices: [{ message: { tool_calls: [{ function: { name: "inspect_parts_evidence", arguments: JSON.stringify(response) } }] } }],
  }));
  let retrievals = 0;
  for (const invalid of [{ toolPlan: ["CHECK_APPLICATION", "CHECK_APPLICATION"] }, { toolPlan: ["CHECK_APPLICATION"], externalFeed: "unknown" }]) {
    response = { ...args, ...invalid };
    await assert.rejects(interpretRecoveryRequest("Find an engine air filter", async () => {
      retrievals++;
      return { records: [], evidenceReferences: [] };
    }, 6000, { reserve: async () => {} }), (error: RecoveryAgentProviderError) => error.code === "PROVIDER_TOOL_ARGUMENTS_INVALID");
  }
  assert.equal(transport.mock.callCount(), 2);
  assert.equal(retrievals, 0);
});

test("customer intent and stated inputs constrain the product result independently of a model's proposed tool or SKU", async () => {
  const { groundedPartsRequest, partsReadIntent, readOnlyPartsResult } = await import("@/modules/demand-recovery/domain/parts-read-intent");
  const extraction = { requestedComponent: "engine air filter", position: "front", quantity: 8 };
  const identity = groundedPartsRequest({requestText:"Identify my car before I decide what to buy."}, source.records, extraction);
  assert.deepEqual(identity, {purpose:"VEHICLE",requestedComponent:null,position:null,quantity:null});
  const result = readOnlyPartsResult(identity.purpose as "VEHICLE", null, null, vehicle, undefined, [app,stock], source.records, ["RESOLVE_VEHICLE"]);
  assert.deepEqual(result.cases, []);
  assert.equal(result.summary, "2020 Honda Civic");
  assert.equal(result.qualification.proposedAction, null);
  const message = "Can you supply three engine air filters? Are they on hand?";
  const supply = groundedPartsRequest({requestText:message}, source.records, {requestedComponent:null,position:null,quantity:null});
  assert.deepEqual(supply, {purpose:"INVENTORY",requestedComponent:"engine air filter",position:null,quantity:3});
  const stockRead = readOnlyPartsResult("INVENTORY",supply.requestedComponent,supply.quantity,vehicle,undefined,[stock],source.records,["CHECK_INVENTORY"]);
  assert.equal(stockRead.qualification.proposedAction, null);
  assert.equal(stockRead.cases[0].productReference, "F-1");
  for (const read of ["Check stock before I order", "Do not order filters", "What would it cost to put in an order?", "What parts fit my car?", "Quote status for my filter?"]) assert.notEqual(partsReadIntent(read), "DRAFT");
  for (const draft of ["Prepare a quote for three engine air filters.", "Please order three engine air filters."]) assert.equal(partsReadIntent(draft),"DRAFT");
});
