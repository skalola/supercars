import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/catalog/diagnostic-codes/route";

function lookup(codes: string[], make?: string) {
  const url = new URL("https://supercardash.com/api/catalog/diagnostic-codes");
  for (const code of codes) url.searchParams.append("code", code);
  if (make) url.searchParams.set("make", make);
  return GET(new NextRequest(url));
}

test("returns generic definitions across OBD-II families and scopes make-specific definitions", async () => {
  const generic = lookup(["B0001", "C0035", "P0128", "P1106", "U0100"]);
  assert.match(generic.headers.get("cache-control") ?? "", /s-maxage/);
  const { entries } = await generic.json();
  assert.deepEqual(Object.keys(entries), ["B0001", "C0035", "P0128", "U0100"]);
  for (const code of Object.keys(entries)) assert.equal(entries[code].scope, "GENERIC");
  assert.match(entries.C0035.title, /verify wheel position/);
  const honda = (await lookup(["P1106"], "honda").json()).entries.P1106;
  const chevrolet = (await lookup(["P1106"], "chevy").json()).entries.P1106;
  assert.equal(honda.make, "honda");
  assert.equal(chevrolet.make, "chevrolet");
  assert.notEqual(honda.title, chevrolet.title);
  assert.deepEqual((await lookup(["P1106"], "unlisted-make").json()).entries, {});
});

test("rejects malformed and unbounded requests", () => {
  assert.equal(lookup([]).status, 400);
  assert.equal(lookup(["P0302-13"]).status, 400);
  assert.equal(lookup(Array.from({ length: 9 }, () => "P0302")).status, 400);
  assert.equal(lookup(["P0302"], "invalid make").status, 400);
});
