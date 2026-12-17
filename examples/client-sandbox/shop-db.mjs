import { clientQueue } from "./client-actions.mjs";
import { randomBytes } from "node:crypto";
import { openDemoDatabase, value } from "./demo-sqlite.mjs";

export async function openShopDatabase(file, { definition, confirmation, maintenance, slots }, maintenanceId) {
  const { query, close } = await openDemoDatabase(file, "shop");
  const bookingKey = `booking:${definition.id}`;
  try {
    await query(`
      BEGIN;
      CREATE TABLE IF NOT EXISTS shop_service (
        id TEXT PRIMARY KEY, maintenance TEXT CHECK (maintenance IS NULL OR json_valid(maintenance))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS shop_job (
        id TEXT PRIMARY KEY REFERENCES shop_service(id), definition TEXT NOT NULL CHECK (json_valid(definition))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS shop_confirmation (
        job_id TEXT PRIMARY KEY REFERENCES shop_job(id), evidence TEXT NOT NULL CHECK (json_valid(evidence))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS appointment_slot (
        id INTEGER PRIMARY KEY, shop TEXT NOT NULL, service_id TEXT NOT NULL REFERENCES shop_service(id),
        starts_at TEXT NOT NULL, available INTEGER NOT NULL CHECK (available IN (0, 1)),
        UNIQUE (shop, service_id, starts_at)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS simulated_booking (
        request_key TEXT PRIMARY KEY, receipt_id TEXT NOT NULL UNIQUE,
        slot_id INTEGER NOT NULL UNIQUE REFERENCES appointment_slot(id), preview TEXT NOT NULL CHECK (json_valid(preview))
      ) STRICT;
      INSERT INTO shop_service VALUES (${value(definition.id)}, NULL), (${value(maintenanceId)}, ${value(JSON.stringify(maintenance))})
        ON CONFLICT(id) DO NOTHING;
      INSERT INTO shop_job VALUES (${value(definition.id)}, ${value(JSON.stringify(definition))}) ON CONFLICT(id) DO NOTHING;
      INSERT INTO shop_confirmation VALUES (${value(definition.id)}, ${value(JSON.stringify(confirmation))})
        ON CONFLICT(job_id) DO NOTHING;
      INSERT INTO appointment_slot (shop, service_id, starts_at, available) VALUES ${slots.map(slot =>
        `(${value(slot.shop)}, ${value(slot.jobId)}, ${value(slot.startsAt)}, ${Number(slot.available)})`).join(", ")}
        ON CONFLICT(shop, service_id, starts_at) DO NOTHING;
      COMMIT;
    `);
  } catch (error) {
    await close();
    throw error;
  }
  return {
    close,
    action: clientQueue(query, ['shop']),
    async lookup(serviceId) {
      const [row] = await query(`
        SELECT service.maintenance, job.definition, confirmation.evidence,
          (SELECT json_group_array(json_object('shop', slot.shop, 'jobId', slot.service_id, 'startsAt', slot.starts_at,
            'available', json(CASE WHEN slot.available = 1 OR booking.request_key = ${value(bookingKey)} THEN 'true' ELSE 'false' END)))
           FROM appointment_slot slot LEFT JOIN simulated_booking booking ON booking.slot_id = slot.id
           WHERE slot.service_id = service.id) AS slots
        FROM shop_service service LEFT JOIN shop_job job ON job.id = service.id
        LEFT JOIN shop_confirmation confirmation ON confirmation.job_id = job.id WHERE service.id = ${value(serviceId)};
      `);
      return row ? { maintenance: JSON.parse(row.maintenance), definition: JSON.parse(row.definition),
        confirmation: JSON.parse(row.evidence), slots: JSON.parse(row.slots) } : { slots: [] };
    },
    async booking() {
      const [row] = await query(`SELECT booking.receipt_id AS receiptId, slot.shop, slot.starts_at AS startsAt
        FROM simulated_booking booking JOIN appointment_slot slot ON slot.id = booking.slot_id;`);
      return row ?? null;
    },
    async confirm(preview) {
      const option = preview?.options?.[0];
      if (preview?.status !== "BOOKING_PREVIEW" || preview.approval !== "REQUIRED" || preview.execution !== "BLOCKED" ||
          preview.jobId !== definition.id || !Number.isSafeInteger(preview.jobRevision) ||
          !Number.isSafeInteger(preview.configurationRevision) || typeof preview.confirmationId !== "string" ||
          !Array.isArray(preview.options) || preview.options.length !== 1 ||
          typeof option?.shop !== "string" || typeof option.startsAt !== "string") return null;
      const receiptId = `sandbox-${randomBytes(12).toString("hex")}`;
      const snapshot = JSON.stringify(preview);
      const [booking] = await query(`
        BEGIN IMMEDIATE;
        INSERT INTO simulated_booking (request_key, receipt_id, slot_id, preview)
        SELECT ${value(bookingKey)}, ${value(receiptId)}, slot.id, ${value(snapshot)}
        FROM appointment_slot slot JOIN shop_job job ON job.id = slot.service_id
        JOIN shop_confirmation confirmation ON confirmation.job_id = job.id
        WHERE slot.shop = ${value(option.shop)} AND slot.starts_at = ${value(option.startsAt)} AND slot.available = 1
          AND job.id = ${value(preview.jobId)} AND json_extract(job.definition, '$.status') = 'PUBLISHED'
          AND json_extract(job.definition, '$.revision') = ${preview.jobRevision}
          AND json_extract(confirmation.evidence, '$.id') = ${value(preview.confirmationId)}
          AND json_extract(confirmation.evidence, '$.status') = 'CONFIRMED'
          AND json_extract(confirmation.evidence, '$.jobRevision') = ${preview.jobRevision}
          AND json_extract(confirmation.evidence, '$.configurationRevision') = ${preview.configurationRevision}
        ON CONFLICT DO NOTHING;
        UPDATE appointment_slot SET available = 0
        WHERE id = (SELECT slot_id FROM simulated_booking WHERE receipt_id = ${value(receiptId)});
        COMMIT;
        SELECT receipt_id, preview FROM simulated_booking WHERE request_key = ${value(bookingKey)} AND preview = ${value(snapshot)};
      `);
      return booking ? { status: "SIMULATED_CONFIRMED", execution: "SIMULATION_ONLY", receiptId: booking.receipt_id,
        preview: JSON.parse(booking.preview) } : null;
    },
    async select(scenario) {
      await query(`
        BEGIN;
        ${slots.map(slot => `UPDATE appointment_slot SET available = CASE WHEN id IN (SELECT slot_id FROM simulated_booking)
          THEN 0 ELSE ${Number(scenario === "nominal" && slot.available)} END
          WHERE shop = ${value(slot.shop)} AND service_id = ${value(slot.jobId)} AND starts_at = ${value(slot.startsAt)};`).join("\n")}
        COMMIT;
      `);
    },
  };
}
