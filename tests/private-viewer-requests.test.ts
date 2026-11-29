import assert from "node:assert/strict";
import test from "node:test";
import { createPrivateViewerRequests } from "../components/site/private-viewer-requests";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

test("concurrent owner panels share one private request, then later mounts get fresh data", async () => {
  const replies = [deferred<Response>(), deferred<Response>()];
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const requests = createPrivateViewerRequests((url, init) => {
    calls.push({ url, init });
    return replies[calls.length - 1].promise;
  });
  const a = requests.acquire<{ isOwner: boolean }>("owner-a", "/api/account/garage-owner?username=alice");
  const b = requests.acquire<{ isOwner: boolean }>("owner-a", "/api/account/garage-owner?username=alice");
  await Promise.resolve();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.cache, "no-store");
  assert.equal(calls[0].init.credentials, "same-origin");
  assert.equal(a.promise, b.promise);
  replies[0].resolve(Response.json({ isOwner: true }));
  assert.deepEqual(await a.promise, { isOwner: true });
  assert.deepEqual(await b.promise, { isOwner: true });
  a.release();
  b.release();

  // Later visits must re-check access, not reuse a fulfilled owner promise.
  const c = requests.acquire("owner-a", "/api/account/garage-owner?username=alice");
  await Promise.resolve();
  assert.equal(calls.length, 2);
  replies[1].resolve(Response.json({ isOwner: false }));
  assert.deepEqual(await c.promise, { isOwner: false });
  c.release();
});

test("different users and resources never share an in-flight private result", async () => {
  const replies = [deferred<Response>(), deferred<Response>(), deferred<Response>()];
  let calls = 0;
  const requests = createPrivateViewerRequests(() => replies[calls++].promise);
  const a = requests.acquire("owner-a", "/api/account/meet-viewer?slug=meet-a");
  const b = requests.acquire("owner-b", "/api/account/meet-viewer?slug=meet-a");
  const otherMeet = requests.acquire("owner-a", "/api/account/meet-viewer?slug=meet-b");
  await Promise.resolve();
  assert.equal(calls, 3);
  assert.notEqual(a.promise, b.promise);
  assert.notEqual(a.promise, otherMeet.promise);
  replies.forEach((reply, index) => reply.resolve(Response.json({ privateAddress: `private-${index}` })));
  assert.deepEqual(await Promise.all([a.promise, b.promise, otherMeet.promise]), [
    { privateAddress: "private-0" }, { privateAddress: "private-1" }, { privateAddress: "private-2" },
  ]);
  a.release(); b.release(); otherMeet.release();
});

test("unmounting one panel preserves its peer's request; the last release aborts it", async () => {
  let signal: AbortSignal | null = null;
  const reply = deferred<Response>();
  const requests = createPrivateViewerRequests((_url, init) => {
    signal = init.signal as AbortSignal;
    return reply.promise;
  });
  const a = requests.acquire("owner-a", "/api/account/club-viewer?slug=club-a");
  const b = requests.acquire("owner-a", "/api/account/club-viewer?slug=club-a");
  await Promise.resolve();
  a.release();
  await Promise.resolve();
  assert.equal((signal as unknown as AbortSignal).aborted, false);
  b.release();
  await Promise.resolve();
  assert.equal((signal as unknown as AbortSignal).aborted, true);
  // Even a transport that ignores abort cannot surface the late private payload.
  reply.resolve(Response.json({ memberEmail: "private@example.test" }));
  await assert.rejects(a.promise, { name: "AbortError" });
});

test("auth invalidation aborts old data and cannot erase a new request for the same user", async () => {
  const replies = [deferred<Response>(), deferred<Response>()];
  const signals: AbortSignal[] = [];
  const requests = createPrivateViewerRequests((_url, init) => {
    const response = replies[signals.length];
    signals.push(init.signal as AbortSignal);
    return response.promise;
  });
  const url = "/api/account/part-build-cars";
  const old = requests.acquire("owner-a", url);
  await Promise.resolve();
  requests.invalidate("owner-a", url);
  assert.equal(signals[0].aborted, true);
  const fresh = requests.acquire("owner-a", url);
  await Promise.resolve();
  replies[0].resolve(Response.json({ garageCars: [{ id: "old-car" }] }));
  await assert.rejects(old.promise, { name: "AbortError" });
  const peer = requests.acquire("owner-a", url);
  assert.equal(peer.promise, fresh.promise);
  replies[1].resolve(Response.json({ garageCars: [{ id: "current-car" }] }));
  assert.deepEqual(await fresh.promise, { garageCars: [{ id: "current-car" }] });
  old.release(); fresh.release(); peer.release();
});

test("rejected authorization returns no private state and failed reads may retry", async () => {
  const statuses = [401, 403, 503, 200];
  let calls = 0;
  const requests = createPrivateViewerRequests(async () => Response.json(
    { secret: "never display errors as signed-in data" }, { status: statuses[calls++] },
  ));
  const first = requests.acquire("owner-a", "/api/account/vehicle-state?vin=test");
  assert.equal(await first.promise, null);
  first.release();
  const second = requests.acquire("owner-a", "/api/account/vehicle-state?vin=test");
  assert.equal(await second.promise, null);
  second.release();
  const failed = requests.acquire("owner-a", "/api/account/vehicle-state?vin=test");
  await assert.rejects(failed.promise, /Unable to load/);
  failed.release();
  const retry = requests.acquire("owner-a", "/api/account/vehicle-state?vin=test");
  assert.deepEqual(await retry.promise, { secret: "never display errors as signed-in data" });
  assert.equal(calls, 4);
  retry.release();
});
