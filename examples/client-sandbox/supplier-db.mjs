import { clientQueue } from "./client-actions.mjs";
import { openDemoDatabase, value } from "./demo-sqlite.mjs";

export async function openSupplierDatabase(file, { sources: [source], applications }, supersession) {
  const { query, close } = await openDemoDatabase(file, "supplier");
  const [direct] = applications;
  const parts = [direct.partId, direct.requirements[0].partId, supersession.fromPartId, supersession.partId];
  try {
    await query(`
      BEGIN;
      CREATE TABLE IF NOT EXISTS catalog_part (id TEXT PRIMARY KEY) STRICT;
      CREATE TABLE IF NOT EXISTS fitment_source (
        id TEXT NOT NULL, revision INTEGER NOT NULL CHECK (revision > 0),
        status TEXT NOT NULL CHECK (status IN ('PUBLISHED', 'WITHDRAWN')),
        PRIMARY KEY (id, revision)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS part_application (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('FITMENT', 'SUPERSESSION')),
        part_id TEXT NOT NULL REFERENCES catalog_part(id),
        position TEXT NOT NULL,
        from_part_id TEXT REFERENCES catalog_part(id),
        vehicle_id TEXT, configuration_revision INTEGER,
        decision TEXT CHECK (decision IN ('DIRECT', 'EXCLUDED', 'CANDIDATE')),
        requirements TEXT NOT NULL CHECK (json_valid(requirements) AND json_type(requirements) = 'array'),
        source_id TEXT NOT NULL, source_revision INTEGER NOT NULL,
        FOREIGN KEY (source_id, source_revision) REFERENCES fitment_source(id, revision)
      ) STRICT;
      INSERT INTO catalog_part (id) VALUES ${parts.map(id => `(${value(id)})`).join(", ")} ON CONFLICT(id) DO NOTHING;
      INSERT INTO fitment_source (id, revision, status)
      VALUES (${value(source.id)}, ${source.revision}, ${value(source.status)}) ON CONFLICT(id, revision) DO NOTHING;
      INSERT INTO part_application (id, kind, part_id, position, from_part_id, vehicle_id, configuration_revision,
        decision, requirements, source_id, source_revision)
      VALUES
        (${value(direct.id)}, 'FITMENT', ${value(direct.partId)}, ${value(direct.position)}, NULL, ${value(direct.vehicleId)},
         ${direct.configurationRevision}, ${value(direct.decision)}, ${value(JSON.stringify(direct.requirements))},
         ${value(source.id)}, ${source.revision}),
        (${value(supersession.id)}, 'SUPERSESSION', ${value(supersession.partId)}, ${value(supersession.position)},
         ${value(supersession.fromPartId)}, NULL, NULL, NULL, '[]', ${value(source.id)}, ${source.revision})
      ON CONFLICT(id) DO NOTHING;
      COMMIT;
    `);
  } catch (error) {
    await close();
    throw error;
  }
  return {
    close,
    action: clientQueue(query, ['supplier']),
    async lookup(partId, position) {
      const rows = await query(`SELECT a.*, s.status FROM part_application a
        JOIN fitment_source s ON s.id = a.source_id AND s.revision = a.source_revision
        WHERE a.part_id = ${value(partId)} AND a.position = ${value(position)}
        ORDER BY a.id;`);
      const sources = new Map();
      const applications = rows.map(row => {
        sources.set(`${row.source_id}:${row.source_revision}`, {
          id: row.source_id, revision: row.source_revision, status: row.status, uses: ["FITMENT"],
        });
        return { id: row.id, kind: row.kind, partId: row.part_id, position: row.position,
          ...(row.from_part_id && { fromPartId: row.from_part_id }),
          ...(row.vehicle_id && { vehicleId: row.vehicle_id, configurationRevision: row.configuration_revision }),
          ...(row.decision && { decision: row.decision }),
          requirements: JSON.parse(row.requirements), sourceId: row.source_id, sourceRevision: row.source_revision };
      });
      return { applications, sources: [...sources.values()] };
    },
    async select(scenario) {
      const incompatible = scenario === "incompatible";
      await query(`
        BEGIN;
        UPDATE fitment_source SET status = ${value(scenario === "withdrawn" ? "WITHDRAWN" : "PUBLISHED")} WHERE id = ${value(source.id)} AND revision = ${source.revision};
        UPDATE part_application SET decision = ${value(incompatible ? "EXCLUDED" : direct.decision)},
          requirements = ${value(JSON.stringify(incompatible ? [] : direct.requirements))}
          WHERE id = ${value(direct.id)};
        COMMIT;
      `);
    },
  };
}
