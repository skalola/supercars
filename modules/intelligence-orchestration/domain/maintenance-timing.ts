import type { CommercialMaintenanceRule, IntelligenceEvaluationRequest } from "./contracts";

export function evaluateMaintenanceTiming(rule: Pick<CommercialMaintenanceRule, "serviceName" | "intervalMiles" | "intervalMonths">, input: {
  mileage?: number | null;
  serviceRecords: NonNullable<IntelligenceEvaluationRequest["serviceRecords"]>;
  now: Date;
}) {
  const intervalMiles = positiveInterval(rule.intervalMiles);
  const intervalMonths = positiveInterval(rule.intervalMonths);
  const interval = [intervalMiles ? `${intervalMiles} miles` : null, intervalMonths ? `${intervalMonths} months` : null].filter(Boolean).join(" or ");
  const records = input.serviceRecords.filter(({ description }) => description?.startsWith(`[${rule.serviceName}]`))
    .flatMap(({ serviceDate, mileage }) => {
      const time = serviceDate ? Date.parse(serviceDate) : null;
      if (time !== null && (!Number.isFinite(time) || time > input.now.getTime())) return [];
      return [{ time, mileage: typeof mileage === "number" && Number.isFinite(mileage) && mileage >= 0 ? mileage : null }];
    });
  const latestTime = records.reduce<number | null>((latest, { time }) => time !== null && (latest === null || time > latest) ? time : latest, null);
  const latestMiles = new Set(records.filter(({ time, mileage }) => time === latestTime && mileage !== null).map(({ mileage }) => mileage!));
  const [firstMileage] = latestMiles;
  const currentMileage = typeof input.mileage === "number" && Number.isFinite(input.mileage) && input.mileage >= 0 ? input.mileage : null;
  const conflictingHistory = (latestTime !== null && latestMiles.size > 1)
    || (latestTime !== null && firstMileage !== undefined && records.some(({ time, mileage }) => time !== latestTime && mileage !== null && mileage > firstMileage))
    || (intervalMonths !== null && latestTime !== null && records.some(({ time, mileage }) => time === null && (mileage === null || firstMileage === undefined)))
    || (currentMileage !== null && records.some(({ mileage }) => mileage !== null && mileage > currentMileage));
  if (conflictingHistory) return { status: "SCHEDULE_ONLY", interval, mileageRemaining: null, calendarDate: null, conflictingHistory } as const;

  const lastMileage = latestMiles.size ? Math.max(...latestMiles) : null;
  const mileageRemaining = intervalMiles && currentMileage !== null && lastMileage !== null ? lastMileage + intervalMiles - currentMileage : null;
  const calendar = intervalMonths && latestTime !== null ? new Date(latestTime) : null;
  if (calendar && intervalMonths) {
    const day = calendar.getUTCDate();
    calendar.setUTCDate(1);
    calendar.setUTCMonth(calendar.getUTCMonth() + intervalMonths);
    const end = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + 1, 0)).getUTCDate();
    calendar.setUTCDate(Math.min(day, end));
  }
  const daysRemaining = calendar ? (calendar.getTime() - input.now.getTime()) / 86_400_000 : null;
  const needsHistory = Boolean((intervalMiles && mileageRemaining === null) || (intervalMonths && daysRemaining === null));
  const due = (mileageRemaining !== null && mileageRemaining <= 0) || (daysRemaining !== null && daysRemaining <= 0);
  const soon = (mileageRemaining !== null && mileageRemaining <= 1000) || (daysRemaining !== null && daysRemaining <= 30);
  return { status: due ? "DUE" : needsHistory || !interval ? "SCHEDULE_ONLY" : soon ? "DUE_SOON" : "UPCOMING",
    interval, mileageRemaining, calendarDate: calendar?.toISOString().slice(0, 10) ?? null, conflictingHistory } as const;
}

function positiveInterval(value: number | null) {
  return value !== null && Number.isSafeInteger(value) && value > 0 ? value : null;
}
