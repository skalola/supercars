export function formatProductionYears(startYear: number | null, endYear: number | null) {
  if (!startYear) return null;
  if (endYear === startYear) return String(startYear);
  return endYear ? `${startYear} - ${endYear}` : `${startYear} - present`;
}

export function formatProductionCount(count: number | null) {
  return count ? count.toLocaleString() : null;
}

export function formatMaintenanceInterval(intervalMiles: number | null, intervalMonths: number | null) {
  const parts = [
    intervalMiles ? `${intervalMiles.toLocaleString()} mi` : null,
    intervalMonths ? `${intervalMonths.toLocaleString()} mo` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" / ") : "As needed";
}

export function formatPartPrice(value: number | null) {
  if (value === null) return "Price pending";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value / 100);
}

export function formatEngineeringLabel(value: string | null | undefined) {
  if (!value || value === "UNKNOWN") return null;
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatPartYearRange(start: number | null, end: number | null) {
  if (start && end) return start === end ? String(start) : `${start}-${end}`;
  if (start) return `${start}+`;
  if (end) return `Through ${end}`;
  return null;
}

export function formatPerformanceMetric(value: number | null, unit: string) {
  return value === null ? "Unknown" : `${value.toLocaleString()} ${unit}`;
}
