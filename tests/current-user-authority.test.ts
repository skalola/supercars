import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { getCurrentUserAuthority, isCurrentAdmin } from "../lib/auth/current-user";
import { prisma } from "../lib/prisma";

const originalFindUser = prisma.user.findUnique;
type AuthorityRow = { id: string; role: string } | null;

function mockUserLookup(resolve: () => Promise<AuthorityRow>) {
  // Prisma delegates expose dynamic methods, so Node's descriptor-based
  // mock.method cannot patch them. Replace only this delegate and restore it.
  const lookup = mock.fn<(...args: unknown[]) => Promise<AuthorityRow>>(resolve);
  prisma.user.findUnique = lookup as unknown as typeof prisma.user.findUnique;
  return lookup;
}

afterEach(() => {
  prisma.user.findUnique = originalFindUser;
  mock.restoreAll();
});

test("missing identities never query the database or gain admin access", async () => {
  const findUser = mockUserLookup(async () => {
    throw new Error("An anonymous viewer must not trigger an authority query");
  });

  assert.equal(await isCurrentAdmin(null), false);
  assert.equal(await isCurrentAdmin(undefined), false);
  assert.equal(await isCurrentAdmin(""), false);
  assert.equal(findUser.mock.callCount(), 0);
});

test("authority reads select only current identity and role", async () => {
  const findUser = mockUserLookup(async () => ({ id: "admin-1", role: "ADMIN" }));

  assert.deepEqual(await getCurrentUserAuthority("admin-1"), { id: "admin-1", role: "ADMIN" });
  assert.deepEqual(findUser.mock.calls[0].arguments[0], {
    where: { id: "admin-1" },
    select: { id: true, role: true },
  });
});

test("a role change or deletion revokes authority on the next independent read", async () => {
  let currentUser: { id: string; role: string } | null = { id: "admin-1", role: "ADMIN" };
  const findUser = mockUserLookup(async () => currentUser);

  assert.equal(await isCurrentAdmin("admin-1"), true);
  currentUser = { id: "admin-1", role: "USER" };
  assert.equal(await isCurrentAdmin("admin-1"), false);
  currentUser = null;
  assert.equal(await isCurrentAdmin("admin-1"), false);
  assert.equal(findUser.mock.callCount(), 3);
});

test("authority comes from the current row, including a newly promoted administrator", async () => {
  let role = "USER";
  mockUserLookup(async () => ({ id: "user-1", role }));

  assert.equal(await isCurrentAdmin("user-1"), false);
  role = "ADMIN";
  assert.equal(await isCurrentAdmin("user-1"), true);
});

test("a failed authority lookup never falls back to a JWT role", async () => {
  mockUserLookup(async () => {
    throw new Error("Database unavailable");
  });

  await assert.rejects(isCurrentAdmin("admin-1"), /Database unavailable/);
});
