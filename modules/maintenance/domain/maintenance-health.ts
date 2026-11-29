export type MaintenanceRuleInput = {
  serviceName: string;
  category?: string | null;
  description?: string | null;
  intervalMiles: number | null;
  intervalMonths: number | null;
};

export type ServiceRecordInput = {
  description: string | null;
  shopName?: string | null;
  mileage: number | null;
};

export function getMaintenanceSummary(
  rule: MaintenanceRuleInput | null,
  currentMileage: number | null,
  serviceRecords: ReadonlyArray<ServiceRecordInput>,
) {
  if (!rule) return { dueAt: "Pending", orBy: "Pending" };
  if (currentMileage === null) return { dueAt: "Add mileage", orBy: "Pending" };

  if (rule.intervalMiles) {
    const records = serviceRecords.filter((record) => record.description?.startsWith(`[${rule.serviceName}]`));
    const lastCompletedMileage = records.reduce((max, record) => Math.max(max, record.mileage || 0), 0);
    let nextMilestone = Math.ceil(currentMileage / rule.intervalMiles) * rule.intervalMiles;
    while (nextMilestone <= lastCompletedMileage) nextMilestone += rule.intervalMiles;
    return {
      dueAt: `${nextMilestone.toLocaleString()} mi`,
      orBy: rule.intervalMonths ? `${rule.intervalMonths} mo` : "Mileage based",
    };
  }

  if (rule.intervalMonths) return { dueAt: "Time based", orBy: `${rule.intervalMonths} mo` };
  return { dueAt: "Inspect", orBy: "As needed" };
}

export function getMaintenanceHealth(
  currentMileage: number | null,
  rules: ReadonlyArray<MaintenanceRuleInput>,
  serviceRecords: ReadonlyArray<ServiceRecordInput>,
) {
  const systems = [
    { label: "Engine", keywords: ["oil", "engine", "spark", "belt"] },
    { label: "Transmission", keywords: ["transmission", "clutch", "gearbox"] },
    { label: "Brakes", keywords: ["brake", "rotor", "pad", "fluid"] },
    { label: "Fluids", keywords: ["fluid", "coolant", "oil"] },
    { label: "Tires", keywords: ["tire", "alignment", "rotation"] },
    { label: "Battery", keywords: ["battery", "electrical"] },
  ];
  const normalizedRecords = serviceRecords.map((record) =>
    [record.description, record.shopName].filter(Boolean).join(" ").toLowerCase(),
  );
  const normalizedRules = rules.map((rule) =>
    [rule.serviceName, rule.category, rule.description].filter(Boolean).join(" ").toLowerCase(),
  );
  const items = systems.map((system) => {
    const hasRecord = normalizedRecords.some((record) => system.keywords.some((keyword) => record.includes(keyword)));
    const hasRule = normalizedRules.some((rule) => system.keywords.some((keyword) => rule.includes(keyword)));
    const status = hasRecord ? "Good" : hasRule && currentMileage !== null ? "Due" : "Pending";
    return { label: system.label, status };
  });
  const completedWeight = items.reduce((score, item) => {
    if (item.status === "Good") return score + 1;
    if (item.status === "Due") return score + 0.55;
    return score + 0.25;
  }, 0);
  const score = Math.round((completedWeight / items.length) * 100);
  const knownCount = items.filter((item) => item.status !== "Pending").length;
  const tone = knownCount === 0 ? "pending" : score >= 80 ? "good" : score >= 55 ? "due" : "risk";
  const label = tone === "pending" ? "Data Pending" : score >= 90 ? "Excellent" : tone === "good" ? "Good" : tone === "due" ? "Due Soon" : "Needs Attention";
  return { score, items, tone, label };
}

export type MaintenanceHealth = ReturnType<typeof getMaintenanceHealth>;
