import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { z } from "zod";
import { enquiryVehicleSchema, PARTS_ENQUIRY_VERSION } from "../../modules/demand-recovery/domain/enquiry-contract";

const ref = z.string().trim().min(1).max(160);
const caseId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,59}$/);
const evidence = z.strictObject({ reference: ref, evidence: z.array(ref).min(1).max(24) });
const expected = z.strictObject({
  supported: z.array(evidence).max(48),
  decisionState: ref.nullable(),
  basketState: z.enum(["REVIEWABLE", "PARTIAL"]).nullable(),
  total: z.strictObject({ currency: z.string().regex(/^[A-Z]{3}$/), amountMinor: z.number().int().nonnegative() }).nullable(),
}).refine(({ supported }) => new Set(supported.map(({ reference }) => reference)).size === supported.length, {
  path: ["supported"], message: "List each supported product reference only once.",
});
const scenario = z.strictObject({
  id: caseId,
  message: z.string().trim().min(1).max(1000),
  vehicle: enquiryVehicleSchema.optional(),
  reviewReference: ref,
  expected,
  replay: z.boolean().optional(),
  followUp: z.strictObject({ message: z.string().trim().min(1).max(500), expected }).optional(),
});

export const partsPilotManifest = z.strictObject({
  mode: z.enum(["synthetic", "retailer"]),
  reviewer: ref,
  approvalReference: ref.optional(),
  revisionChecksum: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  scenarios: z.array(scenario).min(1).max(25),
}).superRefine((manifest, ctx) => {
  if (manifest.mode === "retailer" && !manifest.approvalReference) {
    ctx.addIssue({ code: "custom", path: ["approvalReference"], message: "An approved catalog and test plan reference is required." });
  }
  if (manifest.mode === "retailer" && !manifest.revisionChecksum) {
    ctx.addIssue({ code: "custom", path: ["revisionChecksum"], message: "Pin the approved catalog checksum." });
  }
  if (new Set(manifest.scenarios.map(({ id }) => id)).size !== manifest.scenarios.length) {
    ctx.addIssue({ code: "custom", path: ["scenarios"], message: "Scenario IDs must be unique." });
  }
});

const resultSchema = z.object({
  runId: ref,
  conversationId: ref,
  replayed: z.boolean(),
  executionState: ref,
  decisionState: ref.nullable(),
  productReference: ref.nullish(),
  evidenceReferences: z.array(ref),
  datasetRevision: z.object({ id: ref, classification: z.enum(["SAMPLE", "CUSTOMER"]), checksum: ref }),
  qualification: z.object({ fitmentSupported: z.boolean().optional() }).nullable(),
  solution: z.object({
    requirements: z.array(z.object({
      candidates: z.array(z.object({ reference: ref, fitment: z.object({ status: ref, evidence: z.array(ref) }) })),
    })),
    basket: z.object({ state: ref, total: expected.shape.total }).nullable(),
  }).optional(),
  usage: z.object({ totalTokens: z.number().int().nonnegative().nullable() }),
});

type Result = z.infer<typeof resultSchema>;
type Expected = z.infer<typeof expected>;
type PilotConfig = { origin: string; credential: string; revision: string; executionId: string };

export async function runPartsPilotAcceptance(manifest: z.infer<typeof partsPilotManifest>, config: PilotConfig, fetcher = fetch) {
  const origin = new URL(config.origin);
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) && origin.protocol === "http:";
  if (origin.href !== `${origin.origin}/` || (!loopback && origin.origin !== "https://supercardash.com")) {
    throw new Error("Use the SupercarDash production origin or a loopback HTTP server.");
  }
  if (!caseId.safeParse(config.executionId).success || !ref.safeParse(config.revision).success) {
    throw new Error("Set a valid execution ID and dataset revision.");
  }
  const credentialType = manifest.mode === "retailer" || loopback && config.credential.startsWith("scd_live.") ? "live" : "test";
  if (!new RegExp(`^scd_${credentialType}\\.[A-Za-z0-9_-]{8,64}\\.[A-Za-z0-9_-]{32,128}$`).test(config.credential)) {
    throw new Error(`This execution requires a scoped ${credentialType} API key.`);
  }
  const classification = credentialType === "live" ? "CUSTOMER" : "SAMPLE";

  const reports = [];
  for (const item of manifest.scenarios) {
    const turns = [];
    const initialPayload = { datasetRevisionId: config.revision, message: item.message, ...(item.vehicle ? { vehicle: item.vehicle } : {}) };
    const initial = await send(item.id, "initial", initialPayload, item.expected);
    turns.push(initial.report);
    if (initial.result && !initial.report.failures.length && item.replay) {
      const replay = await send(item.id, "initial", initialPayload, item.expected, initial.result.runId);
      turns.push(replay.report);
    }
    if (initial.result && !turns.some(({ failures }) => failures.length) && item.followUp) {
      const next = await send(item.id, "follow-up", {
        conversationId: initial.result.conversationId, replyToRunId: initial.result.runId, message: item.followUp.message,
        ...(initial.result.decisionState === "NEEDS_CLARIFICATION" ? {} : { intent: "FOLLOW_UP" }),
      }, item.followUp.expected);
      turns.push(next.report);
    }
    reports.push({ scenario: item.id, turns });
    if (turns.some(({ httpStatus }) => [0, 401, 403, 429, 503].includes(httpStatus))) break;
  }

  const primaryTurns = reports.flatMap(({ turns }) => turns.filter((turn) => turn.turn !== "replay"));
  const completedTurns = primaryTurns.filter(({ completed }) => completed);
  const latencies = completedTurns.filter(({ replayed }) => !replayed).map((turn) => turn.elapsedMs).sort((a, b) => a - b);
  return {
    mode: manifest.mode, executionId: config.executionId, datasetRevisionId: config.revision,
    revisionChecksum: manifest.revisionChecksum ?? null,
    requestedScenarios: manifest.scenarios.length, attemptedScenarios: reports.length,
    passingScenarios: reports.filter(({ turns }) => turns.every(({ failures }) => !failures.length)).length,
    unsupportedPositiveTurns: primaryTurns.filter(({ failures }) => failures.includes("UNREVIEWED_POSITIVE_FITMENT")).length,
    usefulResolutionTurns: primaryTurns.filter(({ pass, useful }) => pass && useful).length,
    completedTurns: completedTurns.length,
    freshlyCompletedTurns: latencies.length,
    totalReportedTokens: completedTurns.reduce((sum, turn) => sum + (turn.totalTokens ?? 0), 0),
    unreportedTokenTurns: completedTurns.filter(({ totalTokens }) => totalTokens === null).length,
    latencyP95Ms: latencies.length ? latencies[Math.ceil(latencies.length * .95) - 1] : null,
    reports,
  };

  async function send(id: string, stage: "initial" | "follow-up", input: object, expectation: Expected, replayOf?: string) {
    const key = createHash("sha256").update(JSON.stringify([config.revision, config.executionId, id, stage])).digest("hex");
    const startedAt = performance.now();
    const turn = replayOf ? "replay" : stage;
    let httpStatus = 0;
    let result: Result | undefined;
    let completed = false;
    let failures: string[];
    try {
      const response = await fetcher(new URL("/api/v1/parts/enquiries", origin), {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(20_000),
        headers: { Authorization: `Bearer ${config.credential}`, "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ ...input, solutionVersion: PARTS_ENQUIRY_VERSION }),
      });
      httpStatus = response.status;
      const body = await response.json();
      const parsed = resultSchema.safeParse(body?.data);
      if (!response.ok || !parsed.success) {
        failures = ["REQUEST_FAILED"];
      } else {
        result = parsed.data;
        failures = evaluatePartsPilotTurn(result, expectation);
        if (result.datasetRevision.id !== config.revision || result.datasetRevision.classification !== classification
          || (manifest.revisionChecksum && result.datasetRevision.checksum !== manifest.revisionChecksum)) failures.push("REVISION_MISMATCH");
        if (replayOf && (result.runId !== replayOf || !result.replayed || body?.usage?.units !== 0)) failures.push("REPLAY_MISMATCH");
        completed = result.executionState === "COMPLETED" && [200, 201].includes(httpStatus);
        if (!completed) failures.push("NOT_COMPLETED");
      }
    } catch {
      failures = ["REQUEST_FAILED"];
    }
    const useful = expectation.supported.length > 0 || expectation.decisionState === "UNSUPPORTED" || expectation.decisionState === "INVENTORY_REFRESH_REQUIRED";
    return {
      result,
      report: { turn, httpStatus, elapsedMs: Math.round(performance.now() - startedAt), runId: result?.runId ?? null,
        totalTokens: !replayOf ? result?.usage.totalTokens ?? null : null, failures, pass: failures.length === 0, useful, completed,
        replayed: result?.replayed ?? false },
    };
  }
}

function evaluatePartsPilotTurn(result: Result, expectation: Expected) {
  const expectedProof = new Map(expectation.supported.map((item) => [item.reference, new Set(item.evidence)]));
  const actualProof = new Map<string, Set<string>>();
  const supported = result.solution?.requirements.flatMap(({ candidates }) => candidates
    .filter(({ fitment }) => fitment.status === "SUPPORTED")
    .map((item) => ({ reference: item.reference, evidence: item.fitment.evidence }))) ?? [];
  if (result.qualification?.fitmentSupported) supported.push({ reference: result.productReference ?? "", evidence: result.evidenceReferences });
  let unsupported = false;
  for (const item of supported) {
    const reviewed = expectedProof.get(item.reference);
    if (!reviewed || !item.evidence.length || item.evidence.some((value) => !reviewed.has(value))) unsupported = true;
    const existing = actualProof.get(item.reference) ?? new Set<string>();
    for (const value of item.evidence) existing.add(value);
    actualProof.set(item.reference, existing);
  }
  return [
    ...(unsupported ? ["UNREVIEWED_POSITIVE_FITMENT"] : []),
    ...([...expectedProof].some(([reference, proofs]) => [...proofs].some((proof) => !actualProof.get(reference)?.has(proof))) ? ["MISSING_REVIEWED_FITMENT"] : []),
    ...(result.decisionState !== expectation.decisionState ? ["DECISION_MISMATCH"] : []),
    ...((result.solution?.basket?.state ?? null) !== expectation.basketState ? ["BASKET_STATE_MISMATCH"] : []),
    ...(result.solution?.basket?.total?.currency !== expectation.total?.currency
      || result.solution?.basket?.total?.amountMinor !== expectation.total?.amountMinor ? ["BASKET_TOTAL_MISMATCH"] : []),
  ];
}
