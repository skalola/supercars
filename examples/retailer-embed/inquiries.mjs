import { randomUUID } from "node:crypto";

const endpoint = "https://supercardash.com/api/v1/parts/enquiries";

export function createInquirySession({ credential, datasetRevisionId, fetcher = fetch, makeKey = randomUUID }) {
  let result;
  let pending;
  let inFlight = false;

  return {
    async send(message) {
      message = message.trim();
      if (!message || message.length > (result?.runId ? 500 : 1_000)) {
        return { result, error: "Enter a message within the length limit." };
      }
      if (inFlight) return { result, error: "Your previous message is still being sent." };
      if (pending && pending.message !== message) {
        return { result, error: "Retry the pending message first, or start a new inquiry.", draft: pending.message };
      }
      const body = result?.runId
        ? { conversationId: result.conversationId, replyToRunId: result.runId, message,
            ...(result.decisionState === "NEEDS_CLARIFICATION" ? {} : { intent: "FOLLOW_UP" }) }
        : { datasetRevisionId, message };
      pending ??= { message, key: makeKey(), body: JSON.stringify({ ...body, solutionVersion: "1.0" }) };
      inFlight = true;
      try {
        const response = await fetcher(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json", "Idempotency-Key": pending.key },
          body: pending.body,
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) {
          const retryAfter = response.headers.get("Retry-After");
          if (response.status < 500 && response.status !== 429) pending = undefined;
          const error = response.status === 429 ? "Usage limit reached."
            : response.status === 401 || response.status === 403 ? "The retailer's server credential or dataset access needs attention."
            : response.status === 409 ? "This inquiry has moved on. Start a new inquiry."
            : "The inquiry could not be confirmed.";
          return { result, error, draft: message, retryAfter };
        }
        const next = (await response.json()).data;
        if (!next?.conversationId || !next.runId) throw new Error("Invalid response");
        if (response.status === 202 || ["RUNNING", "CANCEL_REQUESTED"].includes(next.executionState)) {
          return { result, error: "Still processing. Retry the same message to retrieve the result.", draft: message };
        }
        pending = undefined;
        if (["FAILED", "CANCELLED"].includes(next.executionState)) {
          return { result, error: "This attempt did not complete. You can submit a new attempt.", draft: message };
        }
        result = next;
        return { result };
      } catch {
        return { result, error: "The result could not be confirmed. Retry the same message.", draft: message };
      } finally {
        inFlight = false;
      }
    },
    current() { return { result, draft: pending?.message }; },
    reset() { if (!inFlight) { result = undefined; pending = undefined; } },
  };
}
