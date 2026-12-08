import type {
  ModelFamilyHistoryItemView,
  PassportCardView,
} from "./contracts";

type PassportValue = string | number | null | undefined;

export function createPassportCardView(input: {
  kind: "MODEL" | "VIN";
  status: string;
  logoUrl?: string | null;
  fields: ReadonlyArray<readonly [string, PassportValue]>;
  sourceLabel?: string | null;
  sourceHref?: string | null;
}): PassportCardView {
  return {
    title: input.kind === "MODEL" ? "Model Passport" : "Vehicle Passport",
    status: input.status,
    logoUrl: input.logoUrl ?? null,
    fields: input.fields
      .filter((field): field is readonly [string, string | number] => field[1] !== null && field[1] !== undefined && field[1] !== "")
      .map(([label, value]) => ({ label, value: String(value) })),
    source: input.sourceLabel
      ? { label: input.sourceLabel, href: input.sourceHref ?? null }
      : null,
  };
}

export function orderModelFamilyHistory(items: ReadonlyArray<ModelFamilyHistoryItemView>) {
  return [...items].sort((left, right) => {
    if (left.current !== right.current) return left.current ? -1 : 1;
    const leftYear = Number.parseInt(left.years ?? "", 10);
    const rightYear = Number.parseInt(right.years ?? "", 10);
    if (Number.isFinite(leftYear) && Number.isFinite(rightYear) && leftYear !== rightYear) return leftYear - rightYear;
    return left.name.localeCompare(right.name);
  });
}
