import assert from "node:assert/strict";
import test from "node:test";
import { createInquirySession } from "./inquiries.mjs";
import { renderPage } from "./view.mjs";

const first = {
  conversationId: "conversation-1", runId: "run-1", executionState: "COMPLETED", decisionState: "NEEDS_CLARIFICATION",
  summary: "Confirm the configuration", solution: { clarification: { choices: ["demo configuration"] }, requirements: [] },
};
test("replays a timed-out turn with the same key, then continues from the returned run", async () => {
  const requests = [];
  const session = createInquirySession({
    credential: "server-only-key", datasetRevisionId: "demo-revision", makeKey: () => `key-${requests.length + 1}`,
    fetcher: async (_, request) => {
      requests.push(request);
      if (requests.length === 1) throw new DOMException("Timed out", "TimeoutError");
      if (requests.length === 2) return Response.json({ data: first });
      return Response.json({ data: { ...first, runId: "run-2", decisionState: null } });
    },
  });
  assert.match((await session.send("Find pads")).error, /Retry the same message/);
  assert.match((await session.send("Something else")).error, /pending/);
  assert.equal((await session.send("Find pads")).result.runId, "run-1");
  assert.equal(requests[0].headers["Idempotency-Key"], requests[1].headers["Idempotency-Key"]);
  assert.equal(requests[0].body, requests[1].body);
  await session.send("demo configuration");
  assert.deepEqual(JSON.parse(requests[2].body), {
    conversationId: "conversation-1", replyToRunId: "run-1", message: "demo configuration", solutionVersion: "1.0",
  });
  assert.notEqual(requests[1].headers["Idempotency-Key"], requests[2].headers["Idempotency-Key"]);
});

test("preserves retry guidance and renders untrusted result text safely", async () => {
  const session = createInquirySession({
    credential: "server-only-key", datasetRevisionId: "demo-revision",
    fetcher: async () => new Response("", { status: 429, headers: { "Retry-After": "15" } }),
  });
  const blocked = await session.send("Find pads");
  assert.equal(blocked.retryAfter, "15");
  const html = renderPage({ ...blocked, result: { ...first, summary: "<script>unsafe</script>" }, csrf: "local-session" });
  assert.match(html, /Retry after 15/);
  assert.match(html, /&lt;script&gt;unsafe/);
  assert.doesNotMatch(html, /<script>|server-only-key|demo-revision/);
});
