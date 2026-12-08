import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { getE2eEnvironment } from "../../tests/e2e/environment";
import manual from "../../data/mechanic-manuals/tm-9-8000.json";
import meters from "../../examples/engineering-chapters/basic-motor-control-meters.json";
import feedback from "../../examples/engineering-chapters/model-process-control-feedback.json";

// Offline development comparison. These licensed chapter adaptations retain their editions and locators in the source files.
async function main() {
  process.env.DATABASE_URL = getE2eEnvironment().databaseUrl;
  const root = resolve(process.argv[2]);
  const local = createRequire(join(root, "package.json"));
  if (local("./node_modules/@huggingface/transformers/package.json").version !== "4.3.2")
    throw Error("Use the pinned offline lab environment");
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(join(root, "models/bge/onnx/model.onnx"))) hash.update(chunk);
  if (hash.digest("hex") !== "828e1496d7fabb79cfa4dcd84fa38625c0d3d21da474a00f08db0f559940cf35")
    throw Error("Unexpected publisher model");
  const base = process.memoryUsage().rss,
    started = performance.now();
  const { env, pipeline } = local("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = join(root, "models");
  const embed = await pipeline("feature-extraction", "bge", {
    device: "cpu",
    dtype: "fp32",
    local_files_only: true,
    session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
  });
  const loadMs = Math.round(performance.now() - started);
  const vec = async (s: string) => {
    const tensor = await embed(s, { pooling: "cls", normalize: true });
    const v = Array.from(tensor.data as Float32Array);
    if (v.length !== 384 || !v.every(Number.isFinite)) throw Error("Unexpected embedding");
    return JSON.stringify(v);
  };
  const sections = [1515,1622,1683,2229,2249,2261,2924,3326,3336,3350,3363,3737,3744,3961,4179];
  const corpus = [
    ...meters.claims, ...feedback.claims,
    ...[...new Set([...sections, ...Array.from({length:48}, (_,i)=>1500+i*45)])].map(index => ({
      key:"tm-row-"+index, statement:String(manual[index][2])+". "+String(manual[index][3])
    })),
  ];
  const docs = await Promise.all(corpus.map(async row=>({id:row.key,text:row.statement,vector:await vec(row.statement)})));
  const inputs = [
    [
      "My multimeter probes sit on opposite ends of the same cable. What does the display represent?",
      "voltage-between-points",
    ],
    ["What happens if an ohmmeter is used while a circuit is still energized?", "resistance-test-power-state"],
    [
      "The controller's display agrees with its command but both depend on the same faulty transducer.",
      "shared-sensor-dependence",
    ],
    ["How can I tell if the mechanism simply responded later than the electronic request?", "response-over-time"],
    ["What carries heat from lubricated surfaces back into the sump?", "tm-row-1515"],
    ["What keeps cooling liquid moving over hot metal inside the block?", "tm-row-1622"],
    ["Does the pump start moving coolant before the engine warms up?", "tm-row-1683"],
    ["Which generating member stays still while the field rotates?", "tm-row-2229"],
    ["Why use a mechanical lock at cruise instead of a fluid coupling alone?", "tm-row-2924"],
    ["Why might one drive tire spin without the opposite tire propelling the vehicle?", "tm-row-3326"],
    ["Which differential uses friction plates to limit uncontrolled spin?", "tm-row-3363"],
    ["Which front-end alignment angle is analogous to a bicycle fork's tilt?", "tm-row-3737"],
    ["What alignment angle is viewed looking at the front of the wheel?", "tm-row-3744"],
    ["Where in the climate unit does cabin air give up its heat?", "tm-row-4179"],
    ["Which hydraulic brake casting can incorporate the fluid reservoir?", "tm-row-3961"],
    ["Is checking a removed fuse different from measuring voltage in use?", "removed-fuse-continuity"],
    ["What distinguishes a command from the signal that drives an actuator?", "distinguish-loop-signals"],
    ["The actuator output changes but the controlled quantity stays steady when load rises. Why?", "load-compensation"],
    ["tm-row-3326", "tm-row-3326"], ["tm-row-4179", "tm-row-4179"],
  ];
  const queries: { text: string; expected: string; vector: string; ms: number }[] = [];
  for (const [text, expected] of inputs) {
    const start = performance.now();
    queries.push({
      text,
      expected,
      vector: await vec("Represent this sentence for searching relevant passages: " + text),
      ms: Math.round(performance.now() - start),
    });
  }
  const { prisma } = await import("../../lib/prisma");
  const rollback = new Error("Completed isolated readout");
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`CREATE EXTENSION IF NOT EXISTS vector`;
      await tx.$executeRaw`CREATE TEMPORARY TABLE cognitive_lab (id text PRIMARY KEY, statement text, embedding vector(384)) ON COMMIT DROP`;
      for (const d of docs)
        await tx.$executeRaw`INSERT INTO cognitive_lab VALUES (${d.id},${d.text},${d.vector}::vector)`;
      const results = [];
      for (const q of queries) {
        const terms = (q.text.toLowerCase().match(/[a-z]{3,}/g) ?? []).join(" | ");
        const rows = await tx.$queryRaw<{ id: string; lexical: number; semantic: number; score: number; rrf: number }[]>`
          WITH scored AS(SELECT id,ts_rank_cd(to_tsvector('english',statement),to_tsquery('english',${terms})) score,embedding <=> ${q.vector}::vector distance FROM cognitive_lab),
          ranked AS(SELECT *, row_number() OVER(ORDER BY score DESC,id)::int lexical,row_number() OVER(ORDER BY distance,id)::int semantic FROM scored)
          SELECT id,lexical,semantic,score::float8,(CASE WHEN score>0 THEN 1.0/(60+lexical) ELSE 0 END + 1.0/(60+semantic))::float8 rrf FROM ranked ORDER BY rrf DESC,id`;
        const match = rows.find((r) => r.id === q.expected)!;
        results.push({
          expected: q.expected,
          exactHit:docs.some(d=>d.id===q.text && d.id===q.expected),
          queryMs: q.ms,
          lexicalRank: match.score > 0 ? match.lexical : null,
          vectorRank: match.semantic,
          fusedRank: rows.indexOf(match) + 1,
          exactFirstHybridRank:q.text===q.expected ? 1 : rows.indexOf(match)+1,
        });
      }
      console.log(
        JSON.stringify({
          sourceRevisions: [meters.revision, feedback.revision, "TM 9-8000 local edition"],
          documents: docs.length,
          loadMs,
          rssDeltaMiB: Math.round((process.memoryUsage().rss - base) / 1048576),
          results,
        }),
      );
      throw rollback;
    });
  } catch (e) {
    if (e !== rollback) throw e;
  } finally {
    await embed.dispose();
    await prisma.$disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
