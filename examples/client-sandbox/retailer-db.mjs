import { randomBytes } from "node:crypto";
import { openDemoDatabase, value } from "./demo-sqlite.mjs";

const fixtureOrder = "sample-pad-kit-order";

export async function openRetailerDatabase(file, { stockCheckedAt, offers, vehicles, fitmentCatalog }) {
  const { query, close } = await openDemoDatabase(file, "retailer");
  const [product] = offers;
  try {
    await query(`
      BEGIN;
      CREATE TABLE IF NOT EXISTS retailer_product (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, unit TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS retailer_stock (
        evidence_id TEXT PRIMARY KEY, part_id TEXT NOT NULL REFERENCES retailer_product(id),
        retailer TEXT NOT NULL, available INTEGER NOT NULL CHECK (available >= 0),
        amount_minor INTEGER CHECK (amount_minor > 0), currency TEXT, delivery_days INTEGER,
        checked_at TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS retailer_vehicle (
        vin TEXT PRIMARY KEY, record TEXT NOT NULL CHECK (json_valid(record))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS retailer_fitment_catalog (
        part_id TEXT PRIMARY KEY REFERENCES retailer_product(id),
        record TEXT NOT NULL CHECK (json_valid(record))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS demo_cart (
        part_id TEXT PRIMARY KEY REFERENCES retailer_product(id),
        quote TEXT NOT NULL CHECK (json_valid(quote))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS simulated_order (
        request_key TEXT PRIMARY KEY, receipt_id TEXT NOT NULL UNIQUE,
        stock_id TEXT NOT NULL REFERENCES retailer_stock(evidence_id),
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        preview TEXT NOT NULL CHECK (json_valid(preview))
      ) STRICT;
      INSERT INTO retailer_product VALUES (${value(product.partId)}, 'Front brake pad kit', 'set')
        ON CONFLICT(id) DO NOTHING;
      INSERT INTO retailer_vehicle VALUES ${vehicles.map(record => `(${value(record.vin)}, ${value(JSON.stringify(record))})`).join(", ")}
        ON CONFLICT(vin) DO NOTHING;
      INSERT INTO retailer_fitment_catalog VALUES (${value(product.partId)}, ${value(JSON.stringify(fitmentCatalog))})
        ON CONFLICT(part_id) DO NOTHING;
      INSERT INTO retailer_stock VALUES ${offers.map(row =>
        `(${value(row.evidenceId)}, ${value(row.partId)}, ${value(row.retailer)}, ${row.available}, ${row.amountMinor ?? "NULL"},
          ${value(row.currency)}, ${row.deliveryDays ?? "NULL"}, ${value(new Date(stockCheckedAt).toISOString())})`).join(", ")}
        ON CONFLICT(evidence_id) DO NOTHING;
      COMMIT;
    `);
  } catch (error) {
    await close();
    throw error;
  }

  return {
    close,
    async lookup(partId, vin) {
      const rows = await query(`SELECT p.id, p.name, p.unit, s.* FROM retailer_product p
        LEFT JOIN retailer_stock s ON s.part_id = p.id WHERE p.id = ${value(partId)} ORDER BY s.evidence_id;`);
      const [row] = rows;
      const context = vin ? (await query(`
        SELECT (SELECT record FROM retailer_vehicle WHERE vin = ${value(vin)}) AS vehicle,
          (SELECT record FROM retailer_fitment_catalog WHERE part_id = ${value(partId)}) AS catalog;`))[0] : undefined;
      return {
        ...(context && { vehicle: JSON.parse(context.vehicle), fitmentCatalog: JSON.parse(context.catalog) }),
        product: row ? { id: row.id, name: row.name, unit: row.unit } : null,
        offers: rows.filter(row => row.evidence_id).map(row => ({
          retailer: row.retailer, partId, available: row.available, evidenceId: row.evidence_id,
          amountMinor: row.amount_minor, currency: row.currency, deliveryDays: row.delivery_days, checkedAt: row.checked_at,
        })),
        stockCheckedAt: rows.find(row => row.checked_at)?.checked_at ?? null,
      };
    },
    async cart() {
      const [row] = await query("SELECT quote FROM demo_cart;");
      return row ? JSON.parse(row.quote) : null;
    },
    async order() {
      const [row] = await query("SELECT receipt_id AS receiptId FROM simulated_order;");
      return row ?? null;
    },
    async saveCart(preview) {
      const quote = preview?.quote;
      if (preview?.status !== "INTERNAL_DRAFT" || quote?.productReference !== product.partId ||
          quote.quantity !== 1 || !Number.isSafeInteger(quote.unitPriceMinor) || typeof quote.currency !== "string" ||
          typeof quote.inventoryCheckedAt !== "string" || !Array.isArray(quote.evidenceReferences) ||
          !quote.evidenceReferences.includes(product.evidenceId)) return false;
      const binding = preview.vehicleBinding;
      if (binding && (!binding.vehicle?.vin || !binding.catalog || typeof binding.seller!=="string" || !binding.seller.trim()
        || (quote.deliveryDays !== null && !Number.isSafeInteger(quote.deliveryDays)))) return false;
      const snapshot = JSON.stringify(binding ? { ...quote, vehicleBinding: binding } : quote);
      const currentBinding = binding ? `
          AND retailer = ${value(binding.seller)} AND delivery_days IS ${quote.deliveryDays ?? "NULL"}
          AND EXISTS (SELECT 1 FROM retailer_vehicle WHERE vin = ${value(binding.vehicle.vin)}
            AND json(record) = json(${value(JSON.stringify(binding.vehicle))}))
          AND EXISTS (SELECT 1 FROM retailer_fitment_catalog WHERE part_id = ${value(quote.productReference)}
            AND json(record) = json(${value(JSON.stringify(binding.catalog))}))` : "";
      const [change] = await query(`
        INSERT INTO demo_cart (part_id, quote)
        SELECT part_id, ${value(snapshot)} FROM retailer_stock
        WHERE evidence_id = ${value(product.evidenceId)} AND part_id = ${value(quote.productReference)}
          AND available >= 1 AND amount_minor = ${quote.unitPriceMinor} AND currency = ${value(quote.currency)}
          AND checked_at = ${value(quote.inventoryCheckedAt)} ${currentBinding}
        ON CONFLICT(part_id) DO UPDATE SET quote = excluded.quote
        RETURNING part_id;
      `);
      return Boolean(change);
    },
    async confirm(preview) {
      const quote = preview?.quote;
      if (preview?.status !== "INTERNAL_DRAFT" || preview.approval !== "REQUIRED" || preview.execution !== "BLOCKED" ||
          quote?.productReference !== product.partId || !Number.isSafeInteger(quote.quantity) || quote.quantity !== 1 ||
          !Number.isSafeInteger(quote.unitPriceMinor) || quote.unitPriceMinor < 1 ||
          typeof quote.currency !== "string" || typeof quote.inventoryCheckedAt !== "string" ||
          !Array.isArray(quote.evidenceReferences) || !quote.evidenceReferences.includes(product.evidenceId) ||
          (quote.deliveryDays !== null && !Number.isSafeInteger(quote.deliveryDays))) return null;
      const receiptId = `sandbox-${randomBytes(12).toString("hex")}`;
      const snapshot = JSON.stringify(preview);
      const [order] = await query(`
        BEGIN IMMEDIATE;
        INSERT INTO simulated_order (request_key, receipt_id, stock_id, quantity, preview)
        SELECT ${value(fixtureOrder)}, ${value(receiptId)}, evidence_id, ${quote.quantity}, ${value(snapshot)}
        FROM retailer_stock WHERE evidence_id = ${value(product.evidenceId)} AND part_id = ${value(quote.productReference)}
          AND available >= ${quote.quantity} AND amount_minor = ${quote.unitPriceMinor} AND currency = ${value(quote.currency)}
          AND checked_at = ${value(quote.inventoryCheckedAt)} AND delivery_days IS ${quote.deliveryDays ?? "NULL"}
        ON CONFLICT(request_key) DO NOTHING;
        UPDATE retailer_stock SET available = available - ${quote.quantity}
        WHERE evidence_id = ${value(product.evidenceId)}
          AND EXISTS (SELECT 1 FROM simulated_order WHERE receipt_id = ${value(receiptId)});
        COMMIT;
        SELECT receipt_id, preview FROM simulated_order WHERE request_key = ${value(fixtureOrder)} AND preview = ${value(snapshot)};
      `);
      return order ? { status: "SIMULATED_CONFIRMED", execution: "SIMULATION_ONLY", receiptId: order.receipt_id,
        preview: JSON.parse(order.preview) } : null;
    },
    async select(scenario) {
      await query(`UPDATE retailer_stock SET available = CASE
        WHEN evidence_id = ${value(product.evidenceId)} AND ${scenario === "nominal" ? 1 : 0} = 1
        THEN ${product.available} - COALESCE((SELECT quantity FROM simulated_order WHERE request_key = ${value(fixtureOrder)}), 0)
        ELSE 0 END WHERE part_id = ${value(product.partId)};`);
    },
  };
}
