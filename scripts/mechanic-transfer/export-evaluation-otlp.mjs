import { createHash } from "node:crypto";
import { closeSync, fstatSync, openSync, readSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const inputLimit = 4_194_304;
const recordLimit = 256;
const sourceFiles = [
  "shared.jsonl", "verification.json", "retrieval.json", "blind.json", "mapping.json", "marks.json",
];

function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

function read(path) {
  const fd = openSync(path, "r");
  try {
    const stat = fstatSync(fd);
    requireValid(stat.isFile() && stat.size <= inputLimit, "Invalid or oversized receipt file");
    const bytes = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const readSize = readSync(fd, bytes, length, bytes.length - length, null);
      if (readSize === 0) break;
      length += readSize;
    }
    requireValid(length === stat.size, "Receipt file size changed during read");
    return bytes.subarray(0, length);
  } finally {
    closeSync(fd);
  }
}

function attributes(values) {
  return Object.entries(values).flatMap(([name, value]) => {
    let encoded;
    if (typeof value === "boolean") encoded = { boolValue: value };
    if (Number.isSafeInteger(value) && value >= 0) encoded = { intValue: String(value) };
    if (typeof value === "string" && /^[\w.-]{1,80}$/.test(value)) encoded = { stringValue: value };
    return encoded ? [{ key: `eval.${name}`, value: encoded }] : [];
  });
}

function span(traceId, name, values, parentSpanId, suffix = name) {
  return {
    traceId, spanId: hash(`${traceId}:${suffix}`).slice(0, 16),
    ...(parentSpanId ? { parentSpanId } : {}),
    name: `evaluation.${name}`, kind: 1,
    // Required OTLP placeholders. These are not observations of timing or ordering.
    startTimeUnixNano: "1", endTimeUnixNano: "1", attributes: attributes(values),
  };
}

function index(rows) {
  requireValid(Array.isArray(rows) && rows.length <= recordLimit, "Invalid inquiry count");
  const grouped = new Map();
  for (const row of rows) {
    requireValid(/^[A-Z]\d{1,4}$/.test(row?.inquiry) && !grouped.has(row.inquiry),
      "Invalid or duplicate inquiry");
    grouped.set(row.inquiry, row);
  }
  return grouped;
}

function resourceMetrics(call) {
  return {
    "call.status": call.status, "receipt.elapsed_ms": call.elapsedMs,
    "tokens.input": call.inputTokens, "tokens.output": call.outputTokens,
  };
}

function recoverySpans(score, source) {
  const journal = source["shared.jsonl"].toString().trim().split("\n").map((row) => JSON.parse(row));
  const starts = journal.filter((row) => row.kind === "start");
  const engineering = JSON.parse(source["verification.json"]);
  const retrieval = JSON.parse(source["retrieval.json"]);
  const commitment = score.inputQuestionSha256;
  requireValid(/^[a-f0-9]{64}$/.test(commitment) && starts.length === 1 &&
    [starts[0], engineering, retrieval].every((row) => row.questionSha256 === commitment),
  "Mismatched question commitment");
  const grade = index(score.perInquiry);
  const drafts = index(journal.filter((row) => row.kind === "reply"));
  const tools = index(engineering.receipts);
  const search = index(retrieval.answers);
  const ids = [...grade.keys()].sort();
  requireValid([drafts, tools, search].every((rows) =>
    rows.size === grade.size && ids.every((id) => rows.has(id))), "Mismatched inquiry coverage");
  return ids.flatMap((id) => {
    const row = grade.get(id);
    const draft = drafts.get(id);
    const tool = tools.get(id).engineering;
    const candidates = search.get(id);
    requireValid(row.structuredExtraction === draft.extractionStatus &&
      row.deterministicExecution === tool?.execution &&
      row.objectiveVerification === tool?.verification &&
      row.retrievalStatus === candidates.status, "Scorecard stage differs from receipt");
    const traceId = hash(`recovery:${commitment}:${id}`).slice(0, 32);
    const root = span(traceId, "inquiry", { inquiry: id, question_sha256: commitment });
    const spans = [root];
    const add = (name, values, suffix) => spans.push(span(traceId, name, values, root.spanId, suffix));
    if (draft.draft?.status) add("draft", resourceMetrics(draft.draft));
    if (draft.extraction?.status) {
      add("extraction", {
        ...resourceMetrics(draft.extraction), "extraction.status": draft.extractionStatus,
        "extraction.faithful": row.faithfulExtraction,
      });
    }
    const anchors = Object.fromEntries(["state", "exposure"]
      .filter((key) => Object.hasOwn(draft.binding ?? {}, key))
      .map((key) => [`binding.${key}_anchor_present`, draft.binding[key] != null]));
    if (Object.keys(anchors).length > 0) add("binding_receipt", anchors);
    if (tool?.execution && tool.execution !== "NOT_RUN") {
      add("engineering_receipt", {
        "execution.status": tool.execution, "verification.status": tool.verification,
        "verification.reason": tool.proof?.reason, "receipt.elapsed_ms": tool.toolMs,
      });
    }
    if (candidates.status && candidates.status !== "NOT_RUN") {
      add("retrieval_receipt", {
        "retrieval.status": candidates.status, "retrieval.queries": candidates.queries,
        "retrieval.candidates": candidates.retrieved, "retrieval.applicable": candidates.selected?.length,
        "receipt.elapsed_ms": candidates.retrievalMs,
      });
    }
    for (const arm of ["A", "B", "C", "D", "E"]) {
      const result = row.answerGrades?.[arm];
      if (result === 0 || result === 1) {
        add("independent_answer_grade", { arm, "answer.correct": !!result }, `answer:${arm}`);
      }
    }
    return spans;
  });
}

function agentRxSpans(artifact) {
  const ids = new Set();
  requireValid(Array.isArray(artifact.trajectories) && artifact.trajectories.length <= recordLimit,
    "Invalid AgentRx trajectory count");
  const exported = [];
  for (const trajectory of artifact.trajectories) {
    const id = trajectory.trajectory_id;
    requireValid(/^[a-f0-9]{12,64}$/.test(id) && !ids.has(id), "Invalid or duplicate AgentRx trajectory");
    ids.add(id);
    requireValid(Array.isArray(trajectory.steps) && trajectory.steps.length <= 32, "Invalid AgentRx step count");
    const traceId = hash(`agentrx:${id}`).slice(0, 32);
    const root = span(traceId, "agentrx_trajectory", { "agentrx.trajectory_id": id });
    const spans = [root];
    for (const [offset, step] of trajectory.steps.entries()) {
      requireValid(Array.isArray(step.substeps) && step.substeps.length <= 32, "Invalid AgentRx substeps");
      for (const [substep, item] of step.substeps.entries()) {
        if (item.role !== "tool" && item.role !== "assistant") continue;
        let record;
        try {
          record = JSON.parse(item.content);
        } catch {
          continue;
        }
        if (!record || typeof record !== "object") continue;
        const values = {
          "record.mode": record.mode, "record.status": record.status,
          "record.retrieved_count": record.retrievedCount, "record.observation_count": record.observationCount,
          "record.provider_requests": record.providerRequests, "record.capture_error": record.captureError,
          "record.disposition": record.disposition, "record.http_status": record.httpStatus,
        };
        if (attributes(values).length === 0) continue;
        const name = item.role === "tool" ? "agentrx_composite_receipt" : "agentrx_publication_receipt";
        spans.push(span(traceId, name, values, root.spanId, `record:${offset}:${substep}`));
      }
    }
    requireValid(exported.length + spans.length <= 4096, "AgentRx span limit exceeded");
    exported.push(...spans);
  }
  return exported;
}

export function exportOfflineEvaluation(scorecardPath, receiptDirectory, agentRxPath) {
  const score = JSON.parse(read(scorecardPath));
  const sources = Object.fromEntries(sourceFiles.map((name) => {
    const bytes = read(join(receiptDirectory, name));
    requireValid(hash(bytes) === score.inputFilesSha256?.[name], "Receipt digest differs from scorecard");
    return [name, bytes];
  }));
  const agentRx = read(agentRxPath);
  const spans = [...recoverySpans(score, sources), ...agentRxSpans(JSON.parse(agentRx))];
  return { resourceSpans: [{
    resource: { attributes: [
      { key: "service.name", value: { stringValue: "supercars-evaluation-offline" } },
      ...attributes({ "timestamps.synthetic": true, "agentrx.sha256": hash(agentRx) }),
    ] },
    scopeSpans: [{ scope: { name: "evaluation.offline-receipts", version: "1" }, spans }],
  }] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [scorecard, receipts, agentRx, output] = process.argv.slice(2);
  if (process.argv.length !== 6) {
    throw new Error("Usage: node export-evaluation-otlp.mjs <scorecard.json> <receipts-dir> <agentrx.json> <new-output.json>");
  }
  const traces = exportOfflineEvaluation(scorecard, receipts, agentRx);
  writeFileSync(output, JSON.stringify(traces) + "\n", { mode: 0o600, flag: "wx" });
}
