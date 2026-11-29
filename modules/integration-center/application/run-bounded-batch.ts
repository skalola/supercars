import { MAX_BATCH_DURATION_MS, MAX_BATCH_ITEMS, type BatchCheckpoint, type BatchItemResult } from "../domain/contracts";

export async function runBoundedBatch<Input, Output>({
  items,
  checkpoint: previous,
  evaluate,
  durationLimitMs = MAX_BATCH_DURATION_MS,
  now = () => Date.now(),
}: {
  items: ReadonlyArray<Input>;
  checkpoint?: BatchCheckpoint;
  evaluate: (item: Input, index: number) => Promise<Output>;
  durationLimitMs?: number;
  now?: () => number;
}) {
  if (items.length < 1 || items.length > MAX_BATCH_ITEMS) throw new Error(`Batch size must be between 1 and ${MAX_BATCH_ITEMS}.`);
  const startIndex = previous?.nextIndex || 0;
  if (!Number.isInteger(startIndex) || startIndex < 0 || startIndex > items.length || (previous && previous.processedCount !== startIndex)) throw new Error("Batch checkpoint is invalid.");
  if (!Number.isFinite(durationLimitMs) || durationLimitMs < 1 || durationLimitMs > MAX_BATCH_DURATION_MS) throw new Error("Batch duration limit is invalid.");
  const startedAt = now();
  const results: BatchItemResult<Output>[] = [];
  let index = startIndex;
  for (; index < items.length && now() - startedAt < durationLimitMs; index += 1) {
    try {
      results.push({ index, status: "SUCCEEDED", output: await evaluate(items[index], index) });
    } catch (error) {
      results.push({ index, status: "FAILED", errorCode: batchErrorCode(error) });
    }
  }
  const checkpoint: BatchCheckpoint = {
    nextIndex: index,
    processedCount: index,
    succeededCount: (previous?.succeededCount || 0) + results.filter((result) => result.status === "SUCCEEDED").length,
    failedCount: (previous?.failedCount || 0) + results.filter((result) => result.status === "FAILED").length,
    complete: index === items.length,
  };
  return { results, checkpoint };
}

function batchErrorCode(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "ITEM_FAILED";
  return /^[A-Z0-9_]{1,80}$/.test(code) ? code : "ITEM_FAILED";
}
