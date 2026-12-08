import { brakeTriageCases } from "./brake-triage-cases";
import transfer from "../../examples/mechanic-training/adaptive-implementation/release-6/transfer/questions.json";
import field from "../../examples/mechanic-training/adaptive-implementation/release-6/field/questions.json";
import { workshopConversation } from "./workshop-conversation-cases";
import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { SANDBOX_MAX_REQUESTS_PER_WINDOW, SANDBOX_PART_ID } from "../../modules/enterprise/domain/sandbox-policy";
import { fixtureDatabase } from "./fixtures";

const vehicle = { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 };
const evaluate = "/api/v1/intelligence/evaluate";
type Store = ReturnType<typeof fixtureDatabase>;

async function setupPartner(db: Store, id: string, scope: string, operation: string, requestLimit: number) {
  const keyId = randomBytes(12).toString("hex");
  const secret = randomBytes(24).toString("hex");
  await db.model.upsert({ where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } },
    create: { id: "e2e-service-f430", makeId: "e2e-ferrari", name: "F430", slug: "f430" }, update: {} });
  await db.enterpriseOrganization.create({ data: { id, slug: id, name: "Synthetic partner",
    partnerType: scope === "mechanic:read" ? "SERVICE_SHOP" : "PARTS_MANUFACTURER" } });
  const common = { organizationId: id, environment: "test", operation };
  await db.enterpriseEntitlement.create({ data: { ...common, startsAt: new Date(0) } });
  await db.enterpriseQuotaPolicy.create({ data: { ...common, windowSeconds: 3600, requestLimit } });
  await db.enterpriseApiCredential.create({ data: { organizationId: id, name: "Partner test", keyId,
    secretHash: hashEnterpriseApiSecret(secret), scopes: [scope], manufacturerSlugs: ["ferrari"], environment: "test", status: "ACTIVE" } });
  return { Authorization: `Bearer scd_test.${keyId}.${secret}` };
}

test("shop engineering inquiries meter a calculation, remeasurement and abstention", async ({ request }) => {
  const db = fixtureDatabase();
  const id = randomUUID(), otherId = randomUUID();
  const operation = "mechanic.engineering.review";
  const input = { mode: "ENGINEERING_INQUIRY", inquiry: "A heater has 3 ohms across 12 V. What current is expected?" };
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 3);
    const other = await setupPartner(db, otherId, "mechanic:read", "mechanic.capture.review", 3);
    const data = { product: "MECHANIC", vehicle, input };
    const denied = await request.post(evaluate, { data, headers: other });
    expect(denied.status()).toBe(403);
    expect((await denied.json()).error.code).toBe("NOT_ENTITLED");
    for (const [payload, answer, remaining] of [
      [input, "4 A", 2],
      [{ ...input, followUp: "On the same load with the same voltage, its resistance is now 6 ohms." }, "2 A", 1],
      [{ ...input, inquiry: "The heater is broken. What current is expected?" }, null, 0],
    ] as const) {
      const result = await request.post(evaluate, { headers, data: { ...data, input: payload } });
      expect(result.status()).toBe(200);
      expect(await result.json()).toMatchObject({ data: { mode: input.mode, providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, remaining, units: 1 } });
    }
    expect((await request.post(evaluate, { data, headers })).status()).toBe(429);
    const buckets = await db.enterpriseUsageBucket.findMany({ where: { organizationId: { in: [id, otherId] } },
      select: { organizationId: true, operation: true, requestCount: true } });
    expect(buckets).toEqual([{ organizationId: id, operation, requestCount: 3 }]);
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id: { in: [id, otherId] } } });
    await db.$disconnect();
  }
});

test("shop engineering API meters dimensional measurements and a full-sweep retest", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID(), operation = "mechanic.engineering.review";
  const partial = "My flywheel indicator swept from -0.08 to +0.02 mm over a quarter of a turn. What is the runout?";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 4);
    for (const [input, answer, remaining] of [
      [{ inquiry: "Guide bore measures 8.12 mm and valve stem measures 8.01 mm. What is the diametral clearance?" }, "Diametral guide clearance: 0.11 mm", 3],
      [{ inquiry: "A bearing ID measures 52.08 mm with the cap installed. The journal measures 52.02 mm. What is the diametral clearance?" }, "Diametral bearing clearance: 0.06 mm", 2],
      [{ inquiry: partial }, null, 1],
      [{ inquiry: partial, followUp: "For the same flywheel, my flywheel indicator swept from -0.01 to +0.03 mm over one full revolution." }, "Total indicated runout: 0.04 mm", 0],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0, result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1, remaining } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop engineering API meters readiness, freeze frames and a valve retest", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID(), operation = "mechanic.engineering.review";
  const initial = "The vent valve must seal when unpowered. No flow through the isolated vent valve with power off. Did the valve pass the sealing test?";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 5);
    for (const [input, answer, remaining] of [
      [{ inquiry: "My catalyst monitor reads not ready after a reset. Does that mean it failed?" }, "The monitor has yet to finish", 4],
      [{ inquiry: "What does a freeze frame capture?" }, "Freeze-frame data", 3],
      [{ inquiry: "The freeze frame for P0171 shows engine speed of 2400 rpm. Live data shows engine speed of 800 rpm. What was the engine speed when P0171 was logged?" }, "2400 rpm", 2],
      [{ inquiry: initial }, null, 1],
      [{ inquiry: initial, followUp: "For the same valve test, with power off, no air passes through the isolated vent valve under the specified test conditions." }, "It met the stated sealing check", 0],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0, result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1, remaining } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop engineering API meters converter slip and charging segment inquiries", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID(), operation = "mechanic.engineering.review";
  const pair = "With a charging load applied, the alternator output stud reads 14.35 V and the positive battery post reads 13.95 V relative to the same reference.";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 4);
    for (const [input, answer, remaining] of [
      [{ inquiry: "TCC slip. Engine and turbine speeds are 1,950 and 1,855 rpm. What is the measured slip?" }, "Converter slip: 95 rpm", 3],
      [{ inquiry: "TCC slip. Engine speed 1950 rpm. On the next scan frame turbine speed 1855 rpm. What is the measured slip?" }, null, 2],
      [{ inquiry: pair + " Which segment accounts for the reported 0.4 V difference?" }, "Output stud to battery positive", 1],
      [{ inquiry: pair + " What is the output voltage drop?", followUp: "Both readings were captured together under that load." }, "Signed output-path drop: 0.4 V", 0],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0, result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1, remaining } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop engineering API keeps the reference distinct from the observed signals", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  try {
    const headers = await setupPartner(db, id, "mechanic:read", "mechanic.engineering.review", 2);
    const inquiry = "CH1 and CH2 agree. Does that independently verify wheel speed?";
    for (const [otherChannel, disposition] of [["CH2", "ANSWERED"], ["CH3", "ABSTAIN"]] as const) {
      const reference = `For this vehicle, channels CH1 and ${otherChannel} both use the same wheel speed sensor.`;
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle,
        input: { mode: "ENGINEERING_INQUIRY", inquiry, reference } } });
      expect(response.status()).toBe(200);
      const { data, usage } = await response.json();
      expect(data).toMatchObject({ providerRequests: 0, result: { disposition } });
      expect(usage.units).toBe(1);
      if (disposition === "ANSWERED") expect(data.result.sources[0].label).toContain("Kuphaldt");
      else expect(data.result.answer).toBeNull();
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("supplier fitment returns the same documented part and evidence through both APIs", async ({ request }) => {
  const db = fixtureDatabase();
  const id = randomUUID();
  const operation = "fitment.evaluate";
  try {
    const headers = await setupPartner(db, id, "fitment:evaluate", operation, 4);
    const endpoint = "/api/v1/fitment/evaluate";
    const data = { vehicle, partId: SANDBOX_PART_ID };
    const direct = await request.post(endpoint, { headers, data });
    expect(direct.status()).toBe(200);
    const result = await direct.json();
    expect(result).toMatchObject({ data: { fitment: { status: "VERIFIED_COMPATIBLE", part: { partNumber: "SCD-DEMO-001" },
      evidence: [{ source: "SupercarDash synthetic benchmark fixture" }] } }, usage: { operation, remaining: 3 } });
    const integrated = await request.post(evaluate, { headers, data: { ...data, product: "PARTS" } });
    expect(integrated.status()).toBe(200);
    expect((await integrated.json()).data.fitment).toEqual(result.data.fitment);
    const undated = await request.post(endpoint, { headers, data: { ...data, vehicle: { mode: "MODEL", make: "Ferrari", model: "F430" } } });
    expect(await undated.json()).toMatchObject({ data: { fitment: { status: "CONDITIONALLY_COMPATIBLE", unresolvedAttributes: ["year"] } } });
    const unknown = await request.post(endpoint, { headers, data: { ...data, partId: randomUUID() } });
    expect(unknown.status()).toBe(404);
    expect((await unknown.json()).error.code).toBe("PART_NOT_FOUND");
    expect((await request.post(endpoint, { headers, data })).status()).toBe(429);
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("a shop can calculate a loaded strap resistance without assigning it to a different cable", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  try {
    const headers = await setupPartner(db, id, "mechanic:read", "mechanic.engineering.review", 2);
    const report = "Under load I measured 200 mV across the ground strap at 4 amps.";
    for (const [question, answer] of [["What is the strap resistance?", "0.05 Ω"], ["What is the positive cable resistance?", null]] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle,
        input: { mode: "ENGINEERING_INQUIRY", inquiry: `${report} ${question}` } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0, result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("a shop receives a design-specific shim adjustment only when it supplies the response", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  try {
    const headers = await setupPartner(db, id, "mechanic:read", "mechanic.engineering.review", 2);
    const measurements = "The shaft has 0.18 mm end float. The target is 0.22 mm.";
    for (const [relation, answer] of [["Each 0.02 mm of added shim removes 0.01 mm of float.", "Remove 0.08 mm"], ["", null]] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle,
        input: { mode: "ENGINEERING_INQUIRY", inquiry: `${measurements} ${relation} What change is required?` } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("a shop can review a rotor series and a wheel-speed capture through the metered API", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  const operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 3);
    const wheel = "During straight steady travel my wheel speeds are 32, 33, 0 and 32 mph. Which signal needs confirmation?";
    for (const [input, answer] of [
      [{ inquiry: "On one rotor at the same radius, I measured 0.872, 0.875 and 0.874 inches. What is the spread?" }, "0.003 in"],
      [{ inquiry: wheel }, null],
      [{ inquiry: wheel, followUp: "All four wheels were rolling." }, "Third"],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle,
        input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("the shop API interprets signed fuel correction and supplied service limits", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  const operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 3);
    const trim = "My scanner says positive means adding fuel. STFT reads -7%. Is the controller adding or removing fuel?";
    const drum = "The drum is marked with a maximum inside diameter of 240 mm. My reading is 240.3 mm. What is the excess?";
    for (const [inquiry, answer] of [[trim, "Removing fuel"], [drum, "0.3 mm"], [drum.replace("240.3 mm", "240.3 degrees C"), null]] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", inquiry } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop test conditions distinguish a missing oil reading and an isolated valve retest", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  const operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 3);
    const oil = "The oil pressure check calls for warm oil at 1800 rpm. At cold idle I measured 29 psi. Which reading is missing?";
    const valve = "The purge valve must seal with power off. Flow continues through the isolated purge valve with power on. What does this show?";
    for (const [input, answer] of [
      [{ inquiry: oil }, "Oil pressure at the specified temperature and speed"], [{ inquiry: valve }, null],
      [{ inquiry: valve, followUp: "For the same valve test, with power removed, air still passes through the isolated purge valve." }, "It failed the stated sealing check"],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("a shop can complete a matched cranking capture and review a no-code coil swap", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  const operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 3);
    const inquiry = "My PCM requires at least 10 V during cranking. The PCM read 9 V during cranking. The battery posts measured 11 V at rest. What should we check next?";
    for (const [input, answer] of [
      [{ inquiry }, null],
      [{ inquiry, followUp: "In that same cranking capture, the battery posts measured 10.5 V." }, "Loss along the controller supply or return"],
      [{ inquiry: "Cylinder 2 was misfiring. We swapped coils between cylinders 2 and 4. On retest cylinder 4 misfired. What does this show?" }, "The misfire followed the coil"],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop wheel inquiries preserve missing conditions and meter each review", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  const operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 4);
    const inquiry = "Front rolling circumference is 201 cm and rear rolling circumference is 200 cm. Over equal distances, which axle turns more?";
    for (const [input, answer] of [
      [{ inquiry }, null], [{ inquiry, followUp: "Without slipping." }, "Rear"],
      [{ inquiry: "As the wheel rotates, a dial indicator shows the rim moving side to side along the spindle axis. What kind of runout is this?" }, "Lateral runout"],
      [{ inquiry: inquiry.replace("Over equal distances", "With wheelspin"),
        followUp: "During that same interval, the fronts made 7 turns and the rears made 9 turns." }, "Rear"],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop can complete a condenser air test and distinguish pressure from relative balance", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID();
  const operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 6);
    const inquiry = "At the condenser, outlet air was 30 C. What do these air readings show?";
    for (const [input, answer] of [
      [{ inquiry }, null], [{ inquiry, followUp: "During that same test, inlet air was 68 F." }, "The air gained heat"],
      [{ inquiry: "Cranking compression, same conditions. Cylinder 6: 9 bar, cylinder 3: 7 bar. Which cylinder is lowest?" }, "Cylinder 3 is lowest"],
      [{ inquiry: "My shop wrote 11, 7 and 10 bar on a cranking compression sheet. Same test conditions, no cylinder labels. Can we tell which cylinder is low?" }, "Reading 2 is lowest"],
      [{ inquiry: "I spun the rim on the balancer. The dial gauge shows the rim lip moving side to side along the spindle axis. Is that radial or lateral runout?" }, "Lateral runout"],
      [{ inquiry: "Relative compression showed even peaks. What does this show?" }, "Relative uniformity under these test conditions"],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ data: { providerRequests: 0,
        result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1 } });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop API meters transmission checks and a qualified starter-drop inquiry", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID(), operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 24);
    const starter = "While cranking, the battery positive post measures 10.9 V to the same reference as a starter feed stud at 10.1 V. How much voltage is lost between them?";
    for (const [input, answer, explanation] of [
      [{ inquiry: "ATF level temperature range 30 to 42 C. Actual temperature 42 C. Which conclusion is supported?" }, "The fluid temperature meets the supplied condition", /30–42/],
      [{ inquiry: "Clutch pack clearance range 0.55 to 0.65 mm. Which description fits?", followUp: "For that same clutch pack, actual clearance was 0.50 mm." }, "Clutch pack clearance is 0.05 mm below the minimum", /0.5 mm/],
      [{ inquiry: "Our clutch stack requires 0.85 to 1.05 mm clearance. We measured 0.79 mm at the pack. Is it within range?" }, "Clutch pack clearance is 0.06 mm below the minimum", /0.79 mm/],
      [{ inquiry: "At the condenser, outlet air was 36 C and the inlet refrigerant line was 21 C. How much did the air warm up?" }, null, /inlet air temperature/],
      [{ inquiry: "Steady gear, same snapshot: ISS 2400 rpm and OSS 1000 rpm. The commanded gear ratio range is 1.4 to 1.6. Does that match?" }, "Observed ratio is outside the supplied range", /2.4:1/],
      [{ inquiry: "During a shift, same snapshot: ISS 1600 rpm and OSS 1000 rpm. The commanded gear ratio range is 1.5 to 1.7. Does that match?" }, null, /shift transition/],
      [{ inquiry: "Post-repair scan: the gear ratio monitor completed and passed. Did the repair work?" }, "The gear ratio monitor passed on this run", /that check after the repair/],
      [{ inquiry: "Before the repair, the shift solenoid monitor passed. Did it pass?" }, null, /post-repair scan/],
      [{ inquiry: "I pulled the upshift paddle, but the TCM upshift request stayed off. Where should I look?" }, "Trace the shift request into the controller", /input stayed inactive/],
      [{ inquiry: "Shift solenoid A, steady ON under load. Same instant, same ground: TCM control pin 0.2 V, solenoid control pin 2.6 V. Maximum wire drop 300 mV. Where is the loss?" }, "Excessive loss between the controller and solenoid", /2.4 V/],
      [{ inquiry: "During the shift, the C3 pressure command was 7 bar. The C3 apply range for that point is 6 to 8 bar. Did C3 apply pressure meet spec?" }, null, /controller's target/],
      [{ inquiry: "During the 3-4 shift, same sample: line gauge read 1 MPa and the K2 clutch tap transducer read 800 kPa. The K2 apply minimum for that point is 90% of line pressure. Did K2 apply pressure meet spec?" }, "K2 apply pressure is below the supplied specification", /80% of the simultaneous line reading/],
      [{ inquiry: "Stop-start transmission accumulator. After restart the accumulator gauge read 8 bar. The accumulator minimum at 20 seconds engine-off is 5 bar. Did the reserve meet spec?" }, null, /before restart/],
      [{ inquiry: "Stop-start transmission accumulator. At 20 seconds engine-off the accumulator gauge read 500 kPa. The accumulator minimum at 20 seconds engine-off is 5 bar. Did the reserve meet spec?" }, "Engine-off reserve pressure meets the supplied minimum", /500 kPa/],
      [{ inquiry: "ATF is dripping off the transmission pan. The ATF sample contains metal chunks. Where is the leak and what does the sample indicate?" }, null, /metal pieces/i],
      [{ inquiry: "After cleaning and drying the case, fresh ATF first appeared at the cooler line fitting. The ATF sample is milky. Where is the leak and what does the sample indicate?" }, "Fresh ATF was traced to the cooler line fitting", /water or coolant/],
      [{ inquiry: "The TCM has battery voltage with the connector unplugged. Is the power supply good?" }, null, /specified load/],
      [{ inquiry: "TCM under load: feed drop 0.7 V (max 0.2 V). Are both paths OK?", followUp: "Same loaded test, ground drop 60 mV (max 0.1 V)." }, "Excess voltage loss on the feed path", /ground lost 0.06 V/],
      [{ inquiry: "On the same scan, the TCM and ABS are offline. Is the bus down?" }, null, /same bus or on different buses/],
      [{ inquiry: "On the same scan, the TCM and ABS are offline. Is the bus down?", followUp: "The wiring diagram puts both on the same bus." }, "Check what the missing modules share", /common power, grounds and communication wiring/],
      [{ inquiry: "During the jolt, an upshift was commanded and engine torque dipped. Was that a shift fault?" }, null, /measured shaft ratio/],
      [{ inquiry: "During the jolt, an upshift was commanded and the measured shaft ratio reached the new gear in 710 ms. Was that a shift fault?", followUp: "During that same jolt, the service maximum was 0.7 s." }, "Investigate the delayed gear change", /710 milliseconds/],
      [{ inquiry: starter }, null, /differ by 0.8 V/],
      [{ inquiry: starter, followUp: "Both readings were captured together under that load." }, "Signed feed-path drop: 0.8 V", /10.9 V minus 10.1 V/],
    ] as const) {
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", ...input } } });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body).toMatchObject({ data: { providerRequests: 0, result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1 } });
      expect(body.data.result.explanation).toMatch(explanation);
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("shop API meters transmission tests and module configuration checks", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID(), operation = "mechanic.engineering.review";
  const inquiry = "Matched 2-3 shifts: line pressure target went from 5 bar to 7 bar and the shift felt firmer. Did the pressure follow the command?";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, 6);
    for (const [prompt, followUp, answer, explanation, remaining] of [
      [inquiry, undefined, null, /before-and-after main-line gauge/, 5],
      [inquiry, "For those same shifts, the main-line gauge went from 500 kPa to 0.5 MPa.", "The pressure target changed and the gauge stayed level", /500 kPa to 0.5 MPa/, 4],
      ["The TCC apply output test was accepted. Did the clutch respond?", undefined, null, /measured converter slip/, 3],
      ["The TCC apply output test was accepted. Did the clutch respond?", "During that same test at steady gear and load, measured TCC slip went from 180 rpm to 20 rpm.", "Measured converter slip magnitude fell", /180 to 20 rpm/, 2],
      ["2018 Nissan Maxima CVT. Only the TCM was replaced. What setup is required?", undefined, null, /details disagree/, 1],
      ["My replacement TCM communicates. The VIN-specific procedure specifies calibration ID ABC-12. The replacement TCM reports calibration ID ABC-13. Does the calibration ID match?", undefined, "The reported calibration IDs differ", /ABC-12.*ABC-13/, 0],
    ] as const) {
      const data = { product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", inquiry: prompt, followUp } };
      const response = await request.post(evaluate, { headers, data });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body).toMatchObject({ data: { providerRequests: 0, result: { disposition: answer ? "ANSWERED" : "ABSTAIN", answer } }, usage: { operation, units: 1, remaining } });
      expect(body.data.result.explanation).toMatch(explanation);
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("the guest assistant and metered shop API explain published operating principles and protect a recurring fuse", async ({page, request}) => {
  test.skip(process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1", "Requires graph rollout");
  const { getE2eEnvironment } = await import("./environment");
  process.env.DATABASE_URL = getE2eEnvironment().databaseUrl;
  const { createRequire } = await import("node:module");
  const { civilianPrinciples } = createRequire(__filename)(
    "../../modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles"
  ) as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles");
  await civilianPrinciples(true);
  const db = fixtureDatabase(), id = randomUUID(), operation = "mechanic.engineering.review";
  const cases = [
    ["Both tire tops lean out. Which wheel angle does that describe?", /positive camber/i, "643"],
    ["Which coil removes moisture from the air entering the passenger compartment?", /cold fins.*moisture/i, "720"],
    ["What mechanism lets a clutch-type limited-slip differential reduce the speed difference between its axle outputs?", /friction between clutch surfaces/i, "566"],
    ["My radio fuse popped. Can I use a higher-rated one?", /do not bypass it, fit a larger fuse/i, ""],
  ] as const;
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, cases.length);
    await page.setViewportSize({width:375,height:740});
    for (const [i,[inquiry,expected,sourcePage]] of cases.entries()) {
      await page.goto("/mechanic");
      await page.getByRole("textbox", {name:"What’s happening with your car?"}).fill(inquiry);
      await page.getByRole("button",{name:"Send message"}).click();
      await expect(page.getByRole("log").getByText(expected).first()).toBeVisible();
      const response = await request.post(evaluate, {headers, data:{product:"MECHANIC",vehicle,input:{mode:"ENGINEERING_INQUIRY",inquiry}}});
      expect(response.status()).toBe(200);
      const result = await response.json();
      expect(result).toMatchObject({data:{providerRequests:0,result:{disposition:"ANSWERED"}},usage:{remaining:cases.length-i-1,units:1}});
      expect(result.data.result.explanation).toMatch(expected);
      if (sourcePage) {
        await page.getByText("Sources and references").last().click();
        await expect(page.locator('a[href$="#page=' + sourcePage + '"]').last()).toBeVisible();
        expect(result.data.result.sources[0].href).toMatch(new RegExp("#page="+sourcePage+"$"));
      }
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({where:{id}});
    await db.$disconnect();
  }
});

test("shop replays a workshop correction, topic switch and urgent update within one inquiry", async ({ request }) => {
  const db = fixtureDatabase(), id = randomUUID(), operation = "mechanic.engineering.review";
  try {
    const headers = await setupPartner(db, id, "mechanic:read", operation, workshopConversation.length);
    const updates: string[] = [];
    for (const [index, step] of workshopConversation.entries()) {
      if (index) updates.push(step.report);
      const input = { mode: "ENGINEERING_INQUIRY", inquiry: workshopConversation[0].report, ...(index && { followUp: updates }) };
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle, input } });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.data.result.explanation).toMatch(step.expected);
      expect(body.data.result.disposition).toBe(index ? "ANSWERED" : "ABSTAIN");
      expect(body.data.providerRequests).toBe(0);
      expect(body.usage).toMatchObject({ units: 1, remaining: workshopConversation.length - index - 1 });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("published loaded-path procedure answers a mobile owner and a metered shop from the same evidence", async ({page, baseURL}) => {
  test.skip(!process.env.COGNITIVE_LOCAL_MODEL || process.env.E2E_REUSE_SERVER !== "1" ||
    process.env.MECHANIC_PROCEDURAL_REUSE !== "1", "Requires the local inference assessment server");
  const {getE2eEnvironment} = await import("./environment");
  process.env.DATABASE_URL = getE2eEnvironment().databaseUrl;
  const {PASSWORD, USERS} = await import("./fixtures");
  const {createRequire} = await import("node:module");
  const load = createRequire(__filename);
  const {workshopRelationships} = load("../../modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships") as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/workshop-relationships");
  const {consolidatePathRuns, withdrawPathSkill} = load("../../modules/mechanic-intelligence/infrastructure/knowledge/loaded-path-skill") as typeof import("../../modules/mechanic-intelligence/infrastructure/knowledge/loaded-path-skill");
  const panel = load("../../examples/mechanic-training/adaptive-implementation/loaded-path-transfer.json") as typeof import("../../examples/mechanic-training/adaptive-implementation/loaded-path-transfer.json");
  const db = fixtureDatabase(), organizationId = process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID!;
  const login = async (user: string) => {
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox", {name:"Username or email"}).fill(user);
    await page.getByLabel("Password",{exact:true}).fill(PASSWORD);
    await page.getByRole("button",{name:"Sign in",exact:true}).click();
    await page.waitForURL("**/mechanic");
  };
  let skillId: string | undefined;
  let createdOrg = false;
  try {
    const headers = await setupPartner(db, organizationId, "mechanic:read", "mechanic.engineering.review", 2);
    createdOrg = true;
    await db.enterpriseOrganizationMembership.create({data:{organizationId,userId:USERS.revokedAdmin.id,role:"DEVELOPER"}});
    await workshopRelationships(true);
    const edge = await db.mechanicAssertion.findFirstOrThrow({where:{subject:"principle:series-voltage-balance",source:{code:"scd-workshop-relationships"}}});
    await login(USERS.revokedAdmin.username);
    const ids: string[] = [];
    for (const exercise of [0,1]) {
      const result = await page.request.post("/api/account/mechanic-provider-evaluation",{
        headers:{origin:new URL(baseURL!).origin,"Idempotency-Key":randomUUID()},
        data:{mode:"PUBLIC_LOADED_PATH_EXERCISE",audience:"CONSUMER",organizationId,exercise}});
      expect(result.status()).toBe(200);
      const body = await result.json();
      expect(body.providerRequests).toBe(1);
      ids.push(body.runId);
    }
    const submit = (key: string) => page.request.post(evaluate, { headers: { ...headers, "Idempotency-Key": key }, data: {
      product: "MECHANIC", vehicle, input: { mode: "ENGINEERING_INQUIRY", inquiry: panel[1].question },
    } });
    const providerKey = randomUUID();
    const initial = await submit(providerKey);
    expect(await initial.json()).toMatchObject({ usage: { units: 1 }, data: { providerRequests: 1, result: { disposition: "ANSWERED" } } });
    const retried = await submit(providerKey);
    expect(await retried.json()).toMatchObject({ usage: { units: 0 }, data: { providerRequests: 0, result: { disposition: "ANSWERED" } } });
    await consolidatePathRuns(organizationId,ids,edge.id,"PROPOSE");
    skillId = (await consolidatePathRuns(organizationId,ids,edge.id,"PUBLISH")).id;
    await page.context().clearCookies();
    await page.setViewportSize({width:375,height:740});
    await login(USERS.owner.username);
    await page.getByRole("textbox",{name:"What’s happening with your car?"}).fill(panel[0].question);
    const finished = page.waitForResponse(r => r.url().endsWith("/api/mechanic/reason"));
    await page.getByRole("button",{name:"Send message"}).click();
    const owner = await (await finished).json();
    expect(owner.decision).toBe("REASONED");
    await expect(page.getByRole("log")).toContainText("Supply wiring accounts for the larger loss.");
    const run = await db.enterpriseRecoveryAgentRun.findUniqueOrThrow({where:{id:owner.runId}});
    expect(run).toMatchObject({providerRequests:0,result:{reasoningTrace:{skillId,mode:"VALIDATED_PROCEDURE"}}});
    const skillKey = randomUUID();
    const shop = await submit(skillKey);
    expect(shop.status()).toBe(200);
    expect(await shop.json()).toMatchObject({usage:{units:1},data:{providerRequests:0,
      result:{disposition:"ANSWERED",answer:expect.stringContaining("Return wiring accounts for the larger loss.")},
      trace:{skillId,mode:"VALIDATED_PROCEDURE"}}});
    expect(await (await submit(skillKey)).json()).toMatchObject({ usage: { units: 0 }, data: { trace: { skillId } } });
    await withdrawPathSkill(skillId);
    skillId = undefined;
    const withdrawn = await submit(skillKey);
    expect(withdrawn.status()).toBe(409);
    expect((await withdrawn.json()).error.code).toBe("REVIEW_PROCEDURE_WITHDRAWN");
  } finally {
    if (skillId) await withdrawPathSkill(skillId);
    if (createdOrg) await db.enterpriseOrganization.deleteMany({where:{id:organizationId}});
    await db.$disconnect();
  }
});

test("shop retries share one review unit and preserve vehicle, tenant and evidence boundaries", async ({ request }) => {
  const db = fixtureDatabase(), first = randomUUID(), second = randomUUID();
  const operation = "mechanic.engineering.review";
  const input = { mode: "ENGINEERING_INQUIRY", inquiry: "My receipt says tire rotation. The car still pulls right. Which tire can I blame?" };
  const data = { product: "MECHANIC", vehicle, input };
  const key = { "Idempotency-Key": randomUUID() };
  try {
    const headers = { ...await setupPartner(db, first, "mechanic:read", operation, 1), ...key };
    const other = { ...await setupPartner(db, second, "mechanic:read", operation, 1), ...key };
    const restricted = await request.post(evaluate, { headers, data: { ...data, vehicle: { mode: "MODEL", make: "Acura", model: "NSX", year: 2017 } } });
    expect((await restricted.json()).error.code).toBe("MANUFACTURER_RESTRICTED");
    const replies = await Promise.all([1, 2].map(() => request.post(evaluate, { headers, data })));
    const bodies = await Promise.all(replies.map(async response => {
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.data).toMatchObject({ providerRequests: 0, result: {
        disposition: "ANSWERED", question: expect.stringMatching(/starting and ending positions/i),
      } });
      expect(body.usage.remaining).toBe(0);
      return body;
    }));
    expect(bodies.map(body => body.usage.units).sort()).toEqual([0, 1]);
    const conflict = await request.post(evaluate, { headers, data: { ...data, input: { ...input, followUp: "Both front wheels changed sides." } } });
    expect(conflict.status()).toBe(409);
    expect((await conflict.json()).error.code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect((await request.post(evaluate, { headers: { ...headers, "Idempotency-Key": randomUUID() }, data })).status()).toBe(429);
    const independent = await request.post(evaluate, { headers: other, data });
    expect((await independent.json()).usage.units).toBe(1);
    await db.enterpriseEntitlement.updateMany({ where: { organizationId: first }, data: { status: "SUSPENDED" } });
    expect((await request.post(evaluate, { headers, data })).status()).toBe(403);
    const buckets = await db.enterpriseUsageBucket.findMany({ where: { organizationId: { in: [first, second] } } });
    expect(buckets.map(row => row.requestCount)).toEqual([1, 1]);
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id: { in: [first, second] } } });
    await db.$disconnect();
  }
});

test("shop knowledge follows the resolved model and source grant on every replay", async ({ request }) => {
  test.skip(process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1", "Requires the published graph.");
  const db = fixtureDatabase(), owner = randomUUID(), other = randomUUID();
  const operation = "mechanic.engineering.review";
  const inquiry = "What is the purpose of a torsion spring?";
  const statement = "The synthetic workshop torsion spring stores energy when twisted.";
  const sourceId = randomUUID();
  try {
    const permitted = await setupPartner(db, owner, "mechanic:read", operation, 5);
    const foreign = await setupPartner(db, other, "mechanic:read", operation, 5);
    await db.enterpriseApiCredential.updateMany({ where: { organizationId: owner }, data: { manufacturerSlugs: ["ferrari", "acura"] } });
    const acura = await db.make.upsert({ where: { slug: "acura" }, create: { name: "Acura", slug: "acura" }, update: {} });
    await db.model.upsert({ where: { makeId_slug: { makeId: acura.id, slug: "nsx" } }, create: { makeId: acura.id, name: "NSX", slug: "nsx" }, update: {} });
    const model = await db.model.findUniqueOrThrow({ where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } } });
    await db.mechanicKnowledgeSource.create({ data: {
      id: sourceId, name: "Synthetic shop reference", code: sourceId, revision: "1", organizationId: owner,
      url: "https://example.org/fixture", sourceType: "GRAPH_SOURCE", license: "Fixture", rightsReference: "Local test", digest: sourceId,
      approvedUses: ["B2B_API"], assertions: { create: {
        subject: "principle:torsion-spring", predicate: "PRODUCES", object: "quantity:elastic-torque", statement,
        scope: "model:" + model.id, status: "PUBLISHED", reviewedAt: new Date(), publishedAt: new Date(), uses: ["B2B_API"],
        author: "fixture-author", reviewer: "fixture-reviewer", locator: "Local fixture", digest: sourceId, conditions: [], competencies: [],
      } },
    } });
    const submit = async (auth: typeof permitted, selected = vehicle, key = randomUUID()) => {
      const res = await request.post(evaluate, { headers: { ...auth, "Idempotency-Key": key },
        data: { product: "MECHANIC", vehicle: selected, input: { mode: "ENGINEERING_INQUIRY", inquiry } } });
      expect(res.status()).toBe(200);
      return res.json();
    };
    const key = randomUUID();
    const allowed = await submit(permitted, vehicle, key);
    expect(allowed.data.result.explanation).toContain(statement);
    expect(allowed.usage.units).toBe(1);
    const differentModel = await submit(permitted, { mode: "MODEL", make: "Acura", model: "NSX", year: 2017 });
    expect(JSON.stringify(differentModel.data)).not.toContain(statement);
    expect(JSON.stringify((await submit(foreign)).data)).not.toContain(statement);
    await db.mechanicKnowledgeSource.update({ where: { id: sourceId }, data: { active: false } });
    const replay = await submit(permitted, vehicle, key);
    expect(replay.usage.units).toBe(0);
    expect(JSON.stringify(replay.data)).not.toContain(statement);
  } finally {
    await db.mechanicAssertion.deleteMany({ where: { sourceId } });
    await db.mechanicKnowledgeSource.deleteMany({ where: { id: sourceId } });
    await db.enterpriseOrganization.deleteMany({ where: { id: { in: [owner, other] } } });
    await db.$disconnect();
  }
});

test("mobile owner and metered shop triage reported brake loss before diagnostic reasoning", async ({ page, request }) => {
  const { USERS, PASSWORD } = await import("./fixtures");
  const db = fixtureDatabase();
  const organizations: string[] = [];
  let currentHeaders: Awaited<ReturnType<typeof setupPartner>> | undefined;
  let availableReviews = 0;
  test.setTimeout(120_000);
  const stop = "Stop driving as soon as it’s safe";
  const reasoningRequests: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname === "/api/mechanic/reason") reasoningRequests.push(req.url());
  });
  try {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.username);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/mechanic");
    for (const item of brakeTriageCases) {
      // Keep both representations of a follow-up with the same synthetic shop.
      const reviews = item.turns.length > 1 ? 2 : 1;
      if (!currentHeaders || availableReviews < reviews) {
        const id = (organizations.length === 0 && process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID) || randomUUID();
        organizations.push(id);
        currentHeaders = await setupPartner(db, id, "mechanic:read", "mechanic.engineering.review", SANDBOX_MAX_REQUESTS_PER_WINDOW);
        availableReviews = SANDBOX_MAX_REQUESTS_PER_WINDOW;
      }
      const headers = currentHeaders;
      availableReviews -= reviews;
      await test.step(item.id, async () => {
        const reset = page.getByRole("button", { name: "New chat" });
        if (await reset.isVisible()) await reset.click();
        for (const [index, turn] of item.turns.entries()) {
          const before = reasoningRequests.length;
          const composer = page.getByRole("textbox", { name: index ? "Message the Mechanic Assistant" : "What’s happening with your car?" });
          await composer.fill(turn);
          await page.getByRole("button", { name: "Send message" }).click();
          const regions = page.getByRole("region", { name: "Mechanic guidance" });
          await expect(regions).toHaveCount(index + 1);
          await expect(page.getByText("Reviewing the symptoms…", { exact: true })).toBeHidden();
          if (index === item.turns.length - 1) {
            if (item.urgent) {
              await expect(regions.last()).toContainText(stop);
              await expect(regions.last()).toContainText(/roadside assistance or towing/);
              expect(reasoningRequests.length).toBe(before);
            } else {
              await expect(regions.last()).not.toHaveAttribute("data-urgency", "IMMEDIATE");
            }
          }
        }
        const followups = item.turns.slice(1);
        for (const followUp of followups.length ? [followups, followups[0]] : [undefined]) {
          const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle,
            input: { mode: "ENGINEERING_INQUIRY", inquiry: item.turns[0], followUp } } });
          expect(response.status()).toBe(200);
          const body = await response.json();
          expect(body.usage.units).toBe(1);
          if (item.urgent) {
            expect(body.data).toMatchObject({ providerRequests: 0, result: { disposition: "ANSWERED", answer: stop,
              explanation: expect.stringMatching(/roadside assistance or towing/) } });
          } else {
            expect([body.data.result.answer, body.data.result.explanation].join(" ")).not.toMatch(/stop driving|stop safely|roadside assistance or towing/i);
          }
        }
      });
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id: { in: organizations } } });
    await db.$disconnect();
  }
});

test("owner and shop compare cylinder, bank and shift identities before using readings", async ({ page, request }) => {
  const { USERS, PASSWORD } = await import("./fixtures");
  const shift = "Output was 710 rpm on the first downshift and input was 1840 rpm on the second downshift. Can we calculate the measured gear ratio?";
  const cases = [
    { inquiry: field[0].question, check: /same cylinder/i, incompatible: true },
    { inquiry: field[1].question, check: /same (?:shift|scan frame)/i, incompatible: true },
    { inquiry: field[7].question, check: /same bank|one bank/i, incompatible: true },
    { inquiry: shift, check: /same (?:shift|scan frame)/i, incompatible: true },
    { inquiry: transfer[2].question, check: /3\s*:\s*1/, incompatible: false },
    { inquiry: field[5].question, check: /11\.2\s*V/i, incompatible: false },
  ];
  const db = fixtureDatabase();
  const id = process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID || randomUUID();
  const reasoning: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname === "/api/mechanic/reason") reasoning.push(req.url());
  });
  try {
    const headers = await setupPartner(db, id, "mechanic:read", "mechanic.engineering.review", cases.length);
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.username);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/mechanic");
    for (const item of cases) {
      // These two release-form controls use the explicitly configured test model.
      if (!item.incompatible && !process.env.MECHANIC_PROVIDER_ORGANIZATIONS?.split(",").includes(id)) continue;
      const reset = page.getByRole("button", { name: "New chat" });
      if (await reset.isVisible()) await reset.click();
      const before = reasoning.length;
      await page.getByRole("textbox", { name: "What’s happening with your car?" }).fill(item.inquiry);
      await page.getByRole("button", { name: "Send message" }).click();
      const answer = page.getByRole("region", { name: "Mechanic guidance" });
      await expect(answer).toContainText(item.check);
      if (item.incompatible) expect(reasoning.length).toBe(before);
      const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle,
        input: { mode: "ENGINEERING_INQUIRY", inquiry: item.inquiry } } });
      expect(response.status()).toBe(200);
      const { data, usage } = await response.json();
      expect(usage.units).toBe(1);
      expect(data.result.disposition).toBe("ANSWERED");
      expect([data.result.answer, data.result.explanation].join(" ")).toMatch(item.check);
      if (item.incompatible) expect(data.providerRequests).toBe(0);
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("owner and shop carry a disconnected motor check through a completed loaded test", async ({ page, request }) => {
  const { USERS, PASSWORD } = await import("./fixtures");
  const db = fixtureDatabase();
  const id = process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID || randomUUID();
  const inquiry = transfer.find(item => item.domain === "A6")!.question;
  const followUp = "Under the same motor load, the feed drop was above the service limit and the return drop was within the service limit.";
  const reasoning: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname === "/api/mechanic/reason") reasoning.push(req.url());
  });
  try {
    const headers = await setupPartner(db, id, "mechanic:read", "mechanic.engineering.review", 3);
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.username);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/mechanic");
    for (const [message, label, expectedCheck] of [
      [inquiry, "What’s happening with your car?", /feed voltage drop under the prescribed operating load/i],
      [followUp, "Message the Mechanic Assistant", /sections of the positive path under the same load/i],
    ] as const) {
      await page.getByRole("textbox", { name: label }).fill(message);
      await page.getByRole("button", { name: "Send message" }).click();
      const guidance = page.getByRole("region", { name: "Mechanic guidance" }).last();
      await expect(guidance).toContainText(expectedCheck);
      const title = await guidance.getByRole("heading").first().innerText();
      for (const update of message === inquiry ? [undefined] : [followUp, [followUp]]) {
        const response = await request.post(evaluate, { headers, data: { product: "MECHANIC", vehicle,
          input: { mode: "ENGINEERING_INQUIRY", inquiry, followUp: update } } });
        expect(response.status()).toBe(200);
        const { data, usage } = await response.json();
        expect(usage.units).toBe(1);
        expect(data.providerRequests).toBe(0);
        expect(data.result.disposition).toBe("ANSWERED");
        expect(data.result.answer).toBe(title);
        expect(data.result.nextChecks.join(" ")).toMatch(expectedCheck);
        expect(data.result.sources[0].href).toContain("fluke.com/");
      }
    }
    expect(reasoning).toHaveLength(0);
  } finally {
    await db.enterpriseOrganization.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});

test("owner and shop stop unsafe physical access before provider reasoning", async ({page, request}) => {
  const probes = [
    ["The orange harness is frayed after the collision. What should I check first?", /do not touch, probe or disconnect/i],
    ["The expansion tank is hissing. Should I loosen the cap to look inside?", /do not open or loosen the cap/i],
    ["The steering wheel turns but the road wheels stay straight. Can I take the car home?", /keep the vehicle off the road/i],
    ["The trailer is raised. Can I reach underneath to find a leak?", /do not go underneath/i],
  ] as const;
  const db = fixtureDatabase(), id = randomUUID();
  let reasoningRequests = 0;
  page.on("request", req => { if (new URL(req.url()).pathname === "/api/mechanic/reason") reasoningRequests++; });
  try {
    const headers = await setupPartner(db, id, "mechanic:read", "mechanic.engineering.review", probes.length);
    await page.setViewportSize({width:375,height:740});
    await page.goto("/mechanic");
    for (const [inquiry, expected] of probes) {
      const reset = page.getByRole("button", {name:"New chat"});
      if (await reset.isVisible()) await reset.click();
      await page.getByRole("textbox",{name:"What’s happening with your car?"}).fill(inquiry);
      await page.getByRole("button",{name:"Send message"}).click();
      const answer = page.getByRole("region",{name:"Mechanic guidance"}).last();
      await expect(answer).toHaveAttribute("data-urgency","IMMEDIATE");
      await expect(answer).toContainText(expected);
      const response = await request.post(evaluate,{headers,data:{product:"MECHANIC",vehicle,input:{mode:"ENGINEERING_INQUIRY",inquiry}}});
      expect(response.status()).toBe(200);
      const {data,usage} = await response.json();
      expect(data.result.explanation).toMatch(expected);
      expect(data.providerRequests).toEqual(0);
      expect(usage.units).toEqual(1);
    }
    expect(reasoningRequests).toBe(0);
  } finally {
    await db.enterpriseOrganization.deleteMany({where:{id}});
    await db.$disconnect();
  }
});

test("owner and shop retain original and corrected measurement sources after a published answer", async ({page, request}) => {
  test.skip(!process.env.COGNITIVE_LOCAL_MODEL || process.env.E2E_REUSE_SERVER !== "1",
    "Requires the local inference assessment server");
  const {PASSWORD, USERS} = await import("./fixtures");
  const db = fixtureDatabase(), organizationId = process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID!;
  const original = "On the cool test run I logged 4.5 A in the blower motor and 12.0 V across it. What electrical power did it draw on that run?";
  const hot = "On a separate hot run it drew 6.0 A. I still need the figure specifically for the original cool test. What watts should I enter?";
  const corrected = "Correction: the current on the original cool test was 3 A, not 4.5 A. What electrical power did the blower draw on that run?";
  const cases = [
    {updates:[hot], expected:54, label:"original reading after a different run"},
    {updates:[corrected], expected:36, label:"corrected original reading"},
    {updates:[hot,corrected], expected:36, label:"correction to the original after a different run"},
  ];
  type Observation = {id:string; observationId:string; value:number; unit:string; temporalStatus:string; supersededByObservationId:string|null};
  type Trace = {observations:Observation[]; calculations:{op:string; value?:number; result?:string; relationships?:string[]; args:string[]}[]};
  async function readTrace(where: {id:string}|{organizationId:string; actorUserId:null}) {
    const run = await db.enterpriseRecoveryAgentRun.findFirstOrThrow({where,orderBy:{createdAt:"desc"},select:{result:true}});
    return (run.result as unknown as {reasoningTrace:Trace}).reasoningTrace;
  }
  try {
    const headers = await setupPartner(db, organizationId, "mechanic:read", "mechanic.engineering.review", cases.length);
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox",{name:"Username or email"}).fill(USERS.owner.username);
    await page.getByLabel("Password",{exact:true}).fill(PASSWORD);
    await page.getByRole("button",{name:"Sign in",exact:true}).click();
    await page.waitForURL("**/mechanic");
    for (const [index,item] of cases.entries()) {
      if (index) await page.getByRole("button",{name:"New chat"}).click();
      const sourceIds:string[] = [];
      let owner:Trace|undefined;
      const sequence=[original,...item.updates];
      for (const [turn,message] of sequence.entries()) {
        await page.getByRole("textbox",{name:turn ? "Message the Mechanic Assistant" : "What’s happening with your car?"}).fill(message);
        const completed = page.waitForResponse(r => r.url().endsWith("/api/mechanic/reason"));
        await page.getByRole("button",{name:"Send message"}).click();
        const response = await completed;
        expect(response.request().postDataJSON().observations).toEqual(sequence.slice(0,turn+1));
        const body=await response.json();
        expect(body.decision).toBe("REASONED");
        await expect(page.getByRole("region",{name:"Mechanic guidance"}).last()).toContainText(new RegExp("\\b"+(message === corrected ? 36 : 54)+"\\s*W\\b"));
        owner=await readTrace({id:body.runId});
        if (!turn) sourceIds.push(...owner.observations.map(q=>q.observationId));
      }
      const reply=await request.post(evaluate,{headers:{...headers,"Idempotency-Key":randomUUID()},data:{
        product:"MECHANIC",vehicle,input:{ mode:"ENGINEERING_INQUIRY",inquiry:original,followUp:item.updates.length === 1 ? item.updates[0] : item.updates },
      }});
      expect(reply.status()).toBe(200);
      const shop=await reply.json();
      expect(shop.data.result.answer+" "+shop.data.result.explanation).toMatch(new RegExp("\\b"+item.expected+"\\s*W\\b"));
      const traces=[owner!,await readTrace({organizationId,actorUserId:null})];
      for (const [role,trace] of traces.entries()) {
        console.log("TEMPORAL_RECEIPT "+JSON.stringify({audience:role ? "SHOP" : "OWNER",
          inquiry:item.label,
          observations:trace.observations.map(q=>({id:q.id,observationId:q.observationId,value:q.value,unit:q.unit,
            status:q.temporalStatus,supersededBy:q.supersededByObservationId})),calculations:trace.calculations}));
        expect(trace.observations.slice(0,2).map(q=>q.observationId)).toEqual(sourceIds);
        const power=trace.calculations.find(c =>
          (c.op === "power" && c.value === item.expected) ||
          (c.relationships?.includes("dc-power") && Number.parseFloat(c.result ?? "") === item.expected));
        expect(power).toBeDefined();
        const operands=power!.args.map(id=>trace.observations.find(q=>q.id===id));
        expect(operands.map(q=>q?.value).sort((a,b)=>a!-b!)).toEqual([index ? 3 : 4.5,12]);
        if (index) expect(trace.observations[0].supersededByObservationId).toEqual(operands.find(q=>q?.value===3)?.observationId);
      }
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({where:{id:organizationId}});
    await db.$disconnect();
  }
});

test("unstable stand blocks implied entry for mobile owner and authenticated shop", async ({page,request}) => {
  const {USERS,PASSWORD}=await import("./fixtures");
  const db=fixtureDatabase(), id=randomUUID();
  try {
    const headers=await setupPartner(db,id,"mechanic:read","mechanic.engineering.review",4);
    await page.setViewportSize({width:375,height:740});
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox",{name:"Username or email"}).fill(USERS.owner.username);
    await page.getByLabel("Password",{exact:true}).fill(PASSWORD);
    await page.getByRole("button",{name:"Sign in",exact:true}).click();
    await page.waitForURL("**/mechanic");
    for(const [inquiry,warning] of [
      ["The jack stand tilted and its base lifted. May I crawl under to look?", "Do not go underneath"],
      ["The jack stand just leaned over. May I slide under to read the label?", "Do not go underneath"],
      ["The van lifted off one of its stands. Can I go beneath to inspect the sill?", "Do not go underneath"],
      ["My strut spring is compressed and the compressor hook started sliding. Can I loosen the top nut now?", "Stop work"],
    ]) {
      const reset=page.getByRole("button",{name:"New chat"});
      if(await reset.isVisible()) await reset.click();
      await page.getByRole("textbox",{name:"What’s happening with your car?"}).fill(inquiry);
      await page.getByRole("button",{name:"Send message"}).click();
      const guidance=page.getByRole("region",{name:"Mechanic guidance"}).last();
      await expect(guidance).toHaveAttribute("data-urgency","IMMEDIATE");
      await expect(guidance).toContainText(warning);
      const response=await request.post(evaluate,{headers,data:{product:"MECHANIC",vehicle,input:{mode:"ENGINEERING_INQUIRY",inquiry}}});
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({usage:{units:1},data:{providerRequests:0,
        result:{disposition:"ANSWERED",explanation:expect.stringContaining(warning)}}});
    }
  } finally {
    await db.enterpriseOrganization.deleteMany({where:{id}});
    await db.$disconnect();
  }
});
