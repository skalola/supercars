import type { ModelFamilyHistoryItemView } from "./contracts";

const UNSUITABLE_HISTORY = /catalog seed|future inventory|trackers|garage|secondary tuner references|internal/i;

export function createModelHistorySummary(input: {
  title: string;
  description: string | null;
  family: ReadonlyArray<ModelFamilyHistoryItemView>;
  maxLength?: number;
}) {
  const maxLength = Math.min(400, Math.max(120, input.maxLength ?? 400));
  const description = normalize(input.description);
  const usableDescription = description && !UNSUITABLE_HISTORY.test(description) ? description : "";
  const relatedModels = input.family
    .filter((item) => !item.current)
    .map((item) => item.name.trim())
    .filter((name, index, names) => name && names.indexOf(name) === index)
    .slice(0, 6);
  const familySummary = relatedModels.length > 0
    ? `The model family also includes ${formatList(relatedModels)}.`
    : "";
  const fallback = `${input.title} history is awaiting a verified source summary.`;
  const descriptionBudget = familySummary ? maxLength - familySummary.length - 1 : maxLength;
  const boundedDescription = usableDescription && descriptionBudget >= 80
    ? truncateAtWord(usableDescription, descriptionBudget)
    : "";

  return truncateAtWord([boundedDescription, familySummary].filter(Boolean).join(" ") || fallback, maxLength);
}

function normalize(value: string | null) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function formatList(values: string[]) {
  if (values.length === 1) return values[0];
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values.at(-1)}`;
}

function truncateAtWord(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  const candidate = value.slice(0, maxLength - 1);
  const lastSpace = candidate.lastIndexOf(" ");
  return `${candidate.slice(0, lastSpace > maxLength * 0.7 ? lastSpace : candidate.length).trimEnd()}…`;
}
