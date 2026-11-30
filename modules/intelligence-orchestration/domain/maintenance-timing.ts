import type { CommercialMaintenanceRule, IntelligenceEvaluationRequest } from "./contracts";

export function evaluateMaintenanceTiming(rule: CommercialMaintenanceRule, input: {
  mileage?: number | null;
  serviceRecords: NonNullable<IntelligenceEvaluationRequest["serviceRecords"]>;
  now: Date;
}) {
  const records = input.serviceRecords.filter(({ description }) => description?.startsWith(`[${rule.serviceName}]`));
  const miles = records.flatMap(({ mileage }) => typeof mileage === "number" && mileage >= 0 &&
    typeof input.mileage === "number" && mileage <= input.mileage ? [mileage] : []);
  const dates = records.flatMap(({ serviceDate }) => {
    const time = serviceDate ? Date.parse(serviceDate) : NaN;
    return Number.isFinite(time) && time <= input.now.getTime() ? [time] : [];
  });
  const mileageRemaining = rule.intervalMiles && typeof input.mileage === "number" && miles.length
    ? Math.max(...miles) + rule.intervalMiles - input.mileage : null;
  const calendar = rule.intervalMonths && dates.length ? new Date(Math.max(...dates)) : null;
  if (calendar && rule.intervalMonths) {
    const day = calendar.getUTCDate();
    calendar.setUTCDate(1);
    calendar.setUTCMonth(calendar.getUTCMonth() + rule.intervalMonths);
    const end = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + 1, 0)).getUTCDate();
    calendar.setUTCDate(Math.min(day, end));
  }
  const daysRemaining = calendar ? (calendar.getTime() - input.now.getTime()) / 86_400_000 : null;
  const needsHistory = Boolean((rule.intervalMiles && mileageRemaining === null) || (rule.intervalMonths && daysRemaining === null));
  const due = (mileageRemaining !== null && mileageRemaining <= 0) || (daysRemaining !== null && daysRemaining <= 0);
  const soon = (mileageRemaining !== null && mileageRemaining <= 1000) || (daysRemaining !== null && daysRemaining <= 30);
  const interval = [rule.intervalMiles ? `${rule.intervalMiles} miles` : null, rule.intervalMonths ? `${rule.intervalMonths} months` : null].filter(Boolean).join(" or ");
  return { status: due ? "DUE" : needsHistory || !interval ? "SCHEDULE_ONLY" : soon ? "DUE_SOON" : "UPCOMING",
    interval, mileageRemaining, calendarDate: calendar?.toISOString().slice(0, 10) ?? null } as const;
}
