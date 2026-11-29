import { expect, test } from "@playwright/test";

test("versioned manufacturer catalog exposes only the public white-label projection", async ({ request }) => {
  const response = await request.get("/api/v1/manufacturers/ferrari/catalog");
  expect(response.status()).toBe(200);
  expect(response.headers()["x-supercardash-api-version"]).toBe("v1");
  expect(response.headers()["cache-control"]).toContain("public");

  const payload = await response.json();
  expect(payload.apiVersion).toBe("v1");
  expect(payload.contract).toEqual({ visibility: "PUBLIC", scopes: ["catalog:read"] });
  expect(payload.manufacturer).toMatchObject({ name: "Ferrari", slug: "ferrari" });
  expect(payload.models).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: "F40", slug: "f40" }),
  ]));

  const serialized = JSON.stringify(payload);
  for (const privateField of ["ownerId", "userId", "vin", "email", "internalNotes", "adminNotes"]) {
    expect(serialized).not.toContain(privateField);
  }
});

test("versioned manufacturer catalog rejects unconfigured tenants", async ({ request }) => {
  const response = await request.get("/api/v1/manufacturers/not-a-maker/catalog");
  expect(response.status()).toBe(404);
  await expect(response.json()).resolves.toEqual({
    error: { code: "MANUFACTURER_NOT_FOUND", message: "Manufacturer catalog not found." },
  });
});
