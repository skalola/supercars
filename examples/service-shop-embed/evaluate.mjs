// Run this on a shop server with credentials injected by its secret store.
const credential = process.env.SUPERCARDASH_SERVICE_API_KEY;
const scenario = process.argv[2] ?? "recorded";

if (!credential || !["recorded", "unknown"].includes(scenario)) {
  console.error("Set SUPERCARDASH_SERVICE_API_KEY and select recorded or unknown.");
  process.exitCode = 1;
} else {
  try {
    const hasHistory = scenario === "recorded";
    const response = await fetch("https://supercardash.com/api/v1/intelligence/evaluate", {
      method: "POST",
      headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        product: "SERVICE",
        vehicle: hasHistory ? { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 }
          : { mode: "MODEL", make: "Acura", model: "NSX", year: 2017 },
        mileage: 32000,
        serviceRecords: hasHistory ? [{ mileage: 20000, description: "[Synthetic scheduled inspection]" }] : [],
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      const code = payload.error?.code;
      throw new Error(`${response.status} ${typeof code === "string" && /^[A-Z_]{1,60}$/.test(code) ? code : "REQUEST_FAILED"}`);
    }
    const { disposition, recommendations, evidence, unresolvedAttributes } = payload.data;
    console.log(JSON.stringify({ disposition, recommendations, evidence, unresolvedAttributes }, null, 2));
  } catch (error) {
    console.error(error instanceof Error && /^\d{3} [A-Z_]+$/.test(error.message) ? error.message : "Service evaluation was unavailable.");
    process.exitCode = 1;
  }
}
