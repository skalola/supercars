export function routeAdviserEnquiry(message: string, records: readonly unknown[]) {
  const text = message.toUpperCase();
  const references = new Set(records.flatMap((record) =>
    record && typeof record === "object" && "productReference" in record && typeof record.productReference === "string" ? [record.productReference] : [],
  ));
  const mentions = [...references].filter((reference) => {
    const escaped = reference.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^A-Z0-9_/-])${escaped}($|[^A-Z0-9_/-])`, "i").test(text);
  });
  if (!mentions.length) return { task: "FIND_PART" } as const;
  if (mentions.length !== 1) return { task: "CLARIFY_PRODUCT", productReferences: mentions } as const;
  const productReference = mentions[0];
  if (/\b(fit|fits|fitment|compatible|compatibility|work on|work with)\b/i.test(message)) return { task: "CHECK_FITMENT", productReference } as const;
  if (/\b(stock|available|availability|price|cost|quantity|packages?|how much|how many|do you have|in stock)\b/i.test(message)) return { task: "CHECK_STOCK", productReference } as const;
  return { task: "CLARIFY_INTENT", productReference } as const;
}

export function explicitProductConfiguration(message: string, records: readonly unknown[], productReference: string) {
  const conditions = [...new Set(records.flatMap((record) => {
    if (!record || typeof record !== "object" || !("productReference" in record) || record.productReference !== productReference || !("requiredConfiguration" in record) || typeof record.requiredConfiguration !== "string") return [];
    return [record.requiredConfiguration];
  }))];
  return conditions.find((condition) => {
    const escaped = condition.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\bwith (?:the |a |an )?${escaped}(?:\\s+installed)?(?=[.!?,;]|$)`, "i").test(message);
  });
}

export function explicitStockQuantity(message: string, productReference: string) {
  const escaped = productReference.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const amount = message.match(new RegExp(`\\b(\\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)(?:\\s+units?)?\\s+of\\s+(?:the\\s+)?${escaped}(?=$|[^a-z0-9_/-])`, "i"))?.[1]?.toLowerCase();
  if (!amount) return undefined;
  const quantity = /^\d+$/.test(amount) ? Number(amount) : ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(amount) + 1;
  return quantity >= 1 && quantity <= 100 ? quantity : undefined;
}
