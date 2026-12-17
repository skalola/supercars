import { fork } from "node:child_process";
import { randomBytes } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";

export const partnerTasks = {
  automaker: { task: "PROPOSE_FACTORY_BUILD", workflow: "lookup" },
  supplier: { task: "PROPOSE_PART_APPLICATION", workflow: "lookup" },
  retailer: { task: "PROPOSE_STOCKED_OFFER", workflow: "handoff" },
  shop: { task: "PROPOSE_APPOINTMENT_SLOT", workflow: "handoff" },
};

const workerFile = fileURLToPath(new URL("./partner-delegate-worker.mjs", import.meta.url));

export function requestPartnerProposal(client, feed, authorization) {
  const requestId = randomBytes(12).toString("hex");
  const task = partnerTasks[client].task;
  return new Promise((resolve, reject) => {
    const ca = process.env.NODE_EXTRA_CA_CERTS;
    const worker = fork(workerFile, [client], {
      execArgv: [], stdio: ["ignore", "ignore", "ignore", "ipc"],
      env: ca ? { NODE_EXTRA_CA_CERTS: ca } : {},
    });
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      worker.kill();
      error ? reject(error) : resolve(result);
    };
    const unavailable = () => new Error("Partner agent unavailable");
    const timeout = setTimeout(() => finish(unavailable()), 3500);
    worker.once("error", () => finish(unavailable()));
    worker.once("exit", () => finish(unavailable()));
    worker.once("message", message => {
      if (message?.version !== 1 || message.client !== client || message.task !== task || message.requestId !== requestId ||
          message.status !== "PROPOSED" || !Object.hasOwn(message, "proposal")) {
        finish(unavailable());
        return;
      }
      finish(null, message.proposal);
    });
    worker.send({ version: 1, client, task, requestId, feed: feed.href, authorization }, error => {
      if (error) finish(unavailable());
    });
  });
}

export function verifyPartnerProposal(client, proposal, result) {
  let expected = null;
  switch (client) {
    case "automaker":
      if (result.status === "RESOLVED") expected = {
        revision: result.buildRevision, trim: result.trim, engine: result.factory.engine,
        transmission: result.factory.transmission, drivetrain: result.factory.drivetrain,
      };
      break;
    case "supplier":
      if (result.status === "VERIFIED_DIRECT_FIT" && result.evidence.length === 1) {
        const [edge] = result.evidence;
        expected = { assertionId: edge.id, sourceId: edge.sourceId, sourceRevision: edge.sourceRevision };
      }
      break;
    case "retailer":
      if (result.status === "INTERNAL_DRAFT") {
        const { productReference, unitPriceMinor, currency, inventoryCheckedAt, evidenceReferences } = result.quote;
        expected = { partId: productReference, unitPriceMinor, currency,
          inventoryCheckedAt: new Date(inventoryCheckedAt).toISOString(), stockId: evidenceReferences[0] };
      }
      break;
    case "shop":
      if (result.status === "BOOKING_PREVIEW") expected = { jobId: result.jobId, ...result.options[0] };
      break;
  }
  if (!isDeepStrictEqual(proposal, expected)) return { status: "PROPOSAL_WITHHELD", reason: "EVIDENCE_MISMATCH" };
  return expected
    ? { status: "VERIFIED_PROPOSAL", proposal: expected }
    : { status: "NO_VERIFIED_PROPOSAL", reason: result.status };
}
