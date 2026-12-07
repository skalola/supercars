// Offline only. Inputs are the checked candidate export and its corresponding corpus.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createRequire } = require("node:module");
const { gunzipSync } = require("node:zlib");

async function main() {
  const [root, corpusFile, mappingFile] = process.argv.slice(2);
  const local = createRequire(path.resolve(root, "package.json"));
  const modelDir = path.resolve(root, "models");
  const hash = crypto.createHash("sha256");
  for await (const chunk of fs.createReadStream(path.join(modelDir, "bge/onnx/model.onnx"))) hash.update(chunk);
  if (hash.digest("hex") !== "828e1496d7fabb79cfa4dcd84fa38625c0d3d21da474a00f08db0f559940cf35" ||
      local("./node_modules/@huggingface/transformers/package.json").version !== "4.3.2") throw Error("Expected pinned BGE lab");
  const { env, pipeline } = local("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = modelDir;
  const embed = await pipeline("feature-extraction", "bge", { device:"cpu", dtype:"fp32", local_files_only:true,
    session_options:{intraOpNumThreads:2, interOpNumThreads:1} });
  async function vector(text) {
    const tensor = await embed(text, { pooling:"cls", normalize:true });
    if (tensor.data.length !== 384 || !tensor.data.every(Number.isFinite)) throw Error("Invalid embedding");
    return tensor.data;
  }
  const corpus = JSON.parse(fs.readFileSync(corpusFile));
  const baseline = JSON.parse(gunzipSync(fs.readFileSync(mappingFile)));
  if (corpus.length !== Object.keys(baseline.sources).length || corpus.some(e =>
    JSON.stringify(e.sources) !== JSON.stringify(baseline.sources[e.id]))) throw Error("Corpus mismatch");
  const docs = [];
  for (const e of corpus) docs.push({ id:e.id, v:await vector(e.passage) });
  const rows = [];
  for (const r of baseline.rows) {
    const v = await vector("Represent this sentence for searching relevant passages: " + r.objective);
    const scores = docs.map(e => ({id:e.id, score:e.v.reduce((sum, x, j) => sum + x*v[j], 0)}));
    const semantic = scores.sort((a,b) => b.score-a.score || a.id.localeCompare(b.id)).slice(0,5).map(e => e.id);
    const fusion = new Map();
    for (const list of [semantic,r.hybrid]) list.forEach((id,j) => fusion.set(id,(fusion.get(id) || 0)+1/(61+j)));
    const fused = [...fusion].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,5).map(e=>e[0]);
    rows.push({ task:r.task, semantic, fused });
  }
  console.log(JSON.stringify({ status:"OFFLINE_CANDIDATES_ONLY",rows }));
}
main().catch(e => {console.error(e);process.exitCode=1;});
