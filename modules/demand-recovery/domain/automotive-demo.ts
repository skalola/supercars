export const AUTOMOTIVE_DEMO_SOURCE = "SupercarDash synthetic Ferrari demonstration v2";
export const automotiveDemoPrompts = [
  "I need four front brake pads and two front brake rotors for a 2014 Ferrari 458 Italia with demonstration brake package A. OEM only.",
  "Compare front brake pads for a 2014 Ferrari 458 Italia with demonstration brake package A.",
  "I need front brake pads and front brake rotors for a 2018 Ferrari 488 GTB with demonstration brake package B.",
  "What front brake pads fit a 2014 Ferrari 458 Italia?",
  "Do you have four of DEMO-488-FILTER in stock?",
  "Does DEMO-458-PAD-A fit a 2018 Ferrari 488 GTB?",
  "Check stock for DEMO-458-PLUG.",
  "Does DEMO-488-FILTER fit a 2018 Ferrari 488 GTB?",
] as const;

export function automotiveDemoRecords(now: Date) {
  function product(reference: string, family: "458" | "488", component: string,
    productType: "OEM example" | "Aftermarket example", stock?: readonly [number, number, number], configuration?: string, stale = false) {
    const model = family === "458" ? "458 Italia" : "488 GTB";
    const year = family === "458" ? 2014 : 2018;
    const productReference = `DEMO-${family}-${reference}`;
    const application = {
      kind: "APPLICATION", externalId: `${productReference}-application`, productReference, make: "Ferrari", model,
      yearStart: year, yearEnd: year, component, productType, ...(configuration ? { requiredConfiguration: configuration } : {}),
      ...(productReference === "DEMO-458-ROTOR" ? { companionReference: "DEMO-458-HARDWARE", companionRelationship: "OPTIONAL" } : {}),
      evidenceReference: `synthetic-${productReference.toLowerCase()}`,
    };
    return stock ? [application, {
      kind: "INVENTORY", externalId: `${productReference}-inventory`, productReference, availableQuantity: stock[0],
      unitsPerPackage: stock[1], unitPriceMinor: stock[2], currency: "USD",
      checkedAt: new Date(now.getTime() - (stale ? 48 * 3_600_000 : 0)).toISOString(),
    }] : [application];
  }
  const a = "demonstration brake package A";
  const b = "demonstration brake package B";
  return [
    ...product("PAD-A", "458", "front brake pads", "OEM example", [3, 2, 19500], a),
    ...product("PAD-B", "458", "front brake pads", "Aftermarket example", [5, 2, 14900], a),
    ...product("ROTOR", "458", "front brake rotors", "OEM example", [4, 1, 28000], a),
    ...product("REAR-PAD", "458", "rear brake pads", "OEM example", [0, 2, 13000]),
    ...product("REAR-ROTOR", "458", "rear brake rotors", "OEM example", [2, 1, 25000]),
    ...product("HARDWARE", "458", "brake hardware", "OEM example", [6, 1, 3400]),
    ...product("FILTER", "458", "engine air filter", "OEM example", [1, 1, 6100]),
    ...product("PLUG", "458", "spark plug", "Aftermarket example", [2, 4, 8400], undefined, true),
    ...product("PAD", "488", "front brake pads", "OEM example", undefined, b),
    ...product("ROTOR", "488", "front brake rotors", "OEM example", [2, 1, 30000], b),
    ...product("REAR-PAD", "488", "rear brake pads", "Aftermarket example", [2, 2, 11000]),
    ...product("REAR-ROTOR", "488", "rear brake rotors", "OEM example", [0, 1, 29000]),
    ...product("FILTER", "488", "engine air filter", "OEM example", [4, 2, 6500]),
    ...product("CABIN", "488", "cabin air filter", "Aftermarket example", [8, 1, 3800]),
    ...product("PLUG", "488", "spark plug", "OEM example", [1, 4, 9100]),
    { kind: "APPLICATION", externalId: "explicit-488-pad-exclusion", productReference: "DEMO-458-PAD-A", make: "Ferrari",
      model: "488 GTB", yearStart: 2018, yearEnd: 2018, component: "front brake pads", fitmentDecision: "EXCLUDED",
      evidenceReference: "synthetic-explicit-488-pad-exclusion" },
  ];
}

export function isAutomotiveDemoSource(source: string) {
  return source === AUTOMOTIVE_DEMO_SOURCE || source === "SupercarDash synthetic Ferrari demonstration v1";
}
