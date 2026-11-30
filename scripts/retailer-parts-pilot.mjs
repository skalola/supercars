// Run on a retailer server using Node 20+. Keep the key in server secret storage.
import { randomUUID } from "node:crypto";

const endpoint = "https://supercardash.com/api/v1/parts/enquiries";
const credential = process.env.SUPERCARDASH_API_KEY;
const datasetRevisionId = process.env.SUPERCARDASH_DATASET_REVISION;
const pending = new Map();

async function sendEnquiry(payload, turn) {
  // Persist this key with the pending turn in a real integration.
  const key = pending.get(turn) ?? randomUUID();
  pending.set(turn, key);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${credential}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ solutionVersion: "1.0", ...payload }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(`${response.status} ${error.error?.code ?? "REQUEST_FAILED"} (Retry-After: ${response.headers.get("Retry-After") ?? "none"})`);
  }
  return (await response.json()).data;
}

if (!credential || !datasetRevisionId) {
  console.error("Provide SUPERCARDASH_API_KEY and SUPERCARDASH_DATASET_REVISION in the server environment.");
  process.exitCode = 1;
} else {
  try {
    const first = await sendEnquiry({
      datasetRevisionId,
      message: process.argv[2] ?? "I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only.",
    }, "initial");
    console.log(first.summary);
    const answer = process.argv[3];
    const result = answer && first.conversationId && first.runId
      ? await sendEnquiry({
        conversationId: first.conversationId,
        replyToRunId: first.runId,
        message: answer,
        ...(first.decisionState === "NEEDS_CLARIFICATION" ? {} : { intent: "FOLLOW_UP" }),
      }, "continuation")
      : first;
    // Replace this projection with the retailer's own presentation. Never treat it as an order.
    console.dir({ summary: result.summary, clarification: result.solution?.clarification, basket: result.solution?.basket }, { depth: 4 });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Enquiry could not be completed");
    process.exitCode = 1;
  }
}
