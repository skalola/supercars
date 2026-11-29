import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { getFulfillmentByIdForUser } from "../lib/fulfillment/service";
import { prisma } from "../lib/prisma";

const originalFindUser = prisma.user.findUnique;
const originalFindRequest = prisma.fulfillmentRequest.findFirst;

afterEach(() => {
  prisma.user.findUnique = originalFindUser;
  prisma.fulfillmentRequest.findFirst = originalFindRequest;
  mock.restoreAll();
});

function stubTransaction(overrides: Record<string, unknown> = {}) {
  const request = {
    id: "transaction-1",
    buyerId: "buyer-1",
    status: "DRAFT",
    vehicle: null,
    listing: null,
    parties: [],
    packages: [],
    events: [],
    fees: [],
    depositIntents: [],
    ...overrides,
  };
  prisma.fulfillmentRequest.findFirst = mock.fn(async () => request) as unknown as typeof prisma.fulfillmentRequest.findFirst;
}

function stubRole(role: string | null) {
  const lookup = mock.fn(async () => role ? { id: "viewer-1", role } : null);
  prisma.user.findUnique = lookup as unknown as typeof prisma.user.findUnique;
  return lookup;
}

test("ordinary buyers keep access without an extra authority database read", async () => {
  stubTransaction();
  const authority = stubRole("USER");

  const result = await getFulfillmentByIdForUser("transaction-1", "buyer-1", "USER");

  assert.equal("role" in result && result.role, "BUYER");
  assert.equal(authority.mock.callCount(), 0);
});

test("ordinary sellers keep their scoped view without an extra authority read", async () => {
  stubTransaction({ listing: { sellerId: "seller-1" } });
  const authority = stubRole("USER");

  const result = await getFulfillmentByIdForUser("transaction-1", "seller-1", "USER");

  assert.equal("role" in result && result.role, "SELLER");
  assert.equal(authority.mock.callCount(), 0);
  assert.ok("request" in result && result.request);
  assert.equal("parties" in result.request, false);
});

test("a stale ADMIN claim cannot expose another user's transaction after demotion or deletion", async () => {
  stubTransaction();

  for (const currentRole of ["USER", null]) {
    const authority = stubRole(currentRole);
    const result = await getFulfillmentByIdForUser("transaction-1", "viewer-1", "ADMIN");
    assert.equal("error" in result && result.error, "FORBIDDEN");
    assert.equal(authority.mock.callCount(), 1);
  }
});

test("a demoted administrator who is still the buyer receives only buyer access", async () => {
  stubTransaction();
  stubRole("USER");

  const result = await getFulfillmentByIdForUser("transaction-1", "buyer-1", "ADMIN");

  assert.equal("role" in result && result.role, "BUYER");
});

test("a current administrator can inspect a transaction even if the JWT role predates promotion", async () => {
  stubTransaction();
  const authority = stubRole("ADMIN");

  const result = await getFulfillmentByIdForUser("transaction-1", "viewer-1", "USER");

  assert.equal("role" in result && result.role, "ADMIN");
  assert.equal(authority.mock.callCount(), 1);
});
