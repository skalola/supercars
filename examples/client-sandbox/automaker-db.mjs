import { clientQueue } from "./client-actions.mjs";
import { openDemoDatabase, value } from "./demo-sqlite.mjs";

export async function openAutomakerDatabase(file, scenarios) {
  const { query, close } = await openDemoDatabase(file, "automaker");
  const { vin, identity } = scenarios.nominal;
  const lifetimeBatch = [
    { id: "archive-101", unit: "DM-101", date: "2023-04-14", mileage: 12000, service: "Annual oil service" },
    { id: "archive-102", unit: "DM-101", date: "2024-05-03", mileage: 20000, service: "Brake fluid service" },
    { id: "archive-103", unit: "DM-208", date: "2024-07-19", mileage: 39000, service: "Annual oil service" },
  ];
  try {
    await query(`
      BEGIN;
      CREATE TABLE IF NOT EXISTS factory_build (
        vin TEXT PRIMARY KEY CHECK (length(vin) = 17),
        make TEXT NOT NULL, model TEXT NOT NULL,
        model_year INTEGER NOT NULL CHECK (model_year BETWEEN 1886 AND 2100),
        trim TEXT, engine TEXT, transmission TEXT, drivetrain TEXT,
        revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0)
      ) STRICT;
      INSERT INTO factory_build (vin, make, model, model_year, trim, engine, transmission, drivetrain)
      VALUES (${value(vin)}, ${value(identity.make)}, ${value(identity.model)}, ${Number(identity.year)}, ${value(identity.variant)},
        ${value(identity.factoryAttributes.engine)}, ${value(identity.factoryAttributes.transmission)}, ${value(identity.factoryAttributes.drivetrain)})
      ON CONFLICT(vin) DO NOTHING;
      CREATE TABLE IF NOT EXISTS demo_fleet (
        unit TEXT PRIMARY KEY, model TEXT NOT NULL, location TEXT NOT NULL,
        mileage INTEGER NOT NULL, service_at_miles INTEGER NOT NULL, service TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS lifetime_service (
        id TEXT PRIMARY KEY, unit TEXT NOT NULL REFERENCES demo_fleet(unit),
        service_date TEXT NOT NULL, mileage INTEGER NOT NULL, service TEXT NOT NULL
      ) STRICT;
      INSERT INTO demo_fleet VALUES
        ('DM-101', '2020 Touring Sport', 'North showroom', 32000, 31000, 'Engine oil and filter'),
        ('DM-208', '2021 Touring GT', 'Service loaner', 49700, 50000, 'Brake fluid service'),
        ('DM-305', '2023 Touring Sport', 'South showroom', 18000, 22000, 'Annual inspection')
      ON CONFLICT(unit) DO NOTHING;
      COMMIT;
    `);
  } catch (error) {
    await close();
    throw error;
  }
  return {
    close,
    action: clientQueue(query, ['dealer', 'automaker']),
    async fleet() {
      return query("SELECT * FROM demo_fleet ORDER BY unit;");
    },
    async fleetUnit(unit) {
      const [row] = await query(`SELECT * FROM demo_fleet WHERE unit = ${value(unit)};`);
      return row ?? null;
    },
    async history() {
      const imported = await query("SELECT id, unit, service_date AS date, mileage, service FROM lifetime_service ORDER BY service_date,id;");
      const importedIds = new Set(imported.map(row => row.id));
      return { records: [...imported.map(record=>({...record,imported:true})),
        ...lifetimeBatch.filter(record=>!importedIds.has(record.id)).map(record=>({...record,imported:false}))] };
    },
    async importArchive() {
      await query(`INSERT INTO lifetime_service (id, unit, service_date, mileage, service) VALUES ${lifetimeBatch.map(row =>
        `(${value(row.id)}, ${value(row.unit)}, ${value(row.date)}, ${row.mileage}, ${value(row.service)})`).join(", ")}
        ON CONFLICT(id) DO NOTHING;`);
    },
    async lookup(requestedVin) {
      const [row] = await query(`SELECT vin, make, model, model_year, trim, engine, transmission, drivetrain, revision
        FROM factory_build WHERE vin = ${value(requestedVin)};`);
      if (!row) return null;
      const { make, model, model_year: year, trim: variant, engine, transmission, drivetrain } = row;
      return { vin: row.vin, revision: row.revision,
        identity: { make, model, year, variant, factoryAttributes: { engine, transmission, drivetrain } } };
    },
    async select(scenario) {
      const next = scenarios[scenario].identity;
      await query(`UPDATE factory_build SET trim = ${value(next.variant)}, engine = ${value(next.factoryAttributes.engine)},
        transmission = ${value(next.factoryAttributes.transmission)}, drivetrain = ${value(next.factoryAttributes.drivetrain)},
        revision = revision + 1 WHERE vin = ${value(vin)};`);
    },
  };
}
