// Run from the repository root. Output contains paths and dependency names only.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const listed = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { encoding: "utf8", maxBuffer: 16_000_000 });
const paths = [...new Set(listed.split("\0").filter(file =>
  /^(app|components|lib|modules|scripts|tests|data|prisma|examples|types|docs|\.github)\//.test(file) ||
  /^(auth\.ts|proxy\.ts|migration\.sql|README\.md|package(-lock)?\.json|[^/]+\.config\.[^/]+|vercel\.json|tsconfig\.json)$/.test(file)
))].filter(file => /\.(?:tsx?|jsx?|mjs|cjs|py|swift|prisma|sql|json|ya?ml|css|md)$/.test(file)).sort();
const known = new Set(paths);
const tracked = new Set(execFileSync("git", ["ls-files", "-z"], {encoding:"utf8"}).split("\0"));
const files = new Map();
const inbound = new Map();
function resolve(from, spec) {
  if (!spec.startsWith("@/") && !spec.startsWith(".")) return;
  const stem = spec.startsWith("@/") ? spec.slice(2) : path.posix.join(path.posix.dirname(from), spec);
  return [stem, ...[".ts",".tsx",".js",".mjs",".cjs",".json","/index.ts","/index.tsx"].map(ext => stem + ext)].find(p => known.has(p));
}
function isTest(p) { return p.startsWith("tests/") || /\.(test|spec)\.[jt]sx?$/.test(p); }
function isEntry(p) { return /^app\/(.*\/)?(page|route|layout|error|loading|not-found|sitemap|robots|template|default)\.[jt]sx?$/.test(p) || p === "proxy.ts"; }
const models = [...readFileSync("prisma/schema.prisma","utf8").matchAll(/^model (\w+)/gm)].map(m => m[1]);
const modelNames = new Map(models.flatMap(name => [[name, name],[name[0].toLowerCase()+name.slice(1), name]]));
const securityChecks = [
  ["enterprise credential and scope", /\b(?:authorizeEnterpriseRoute|authenticateEnterpriseRequest|canAccessManufacturer)\s*\(/],
  ["session or administrator admission", /\b(?:auth|requireAdmin|requireSiteAdmin)\s*\(/],
  ["capability policy", /\b(?:capabilityAllowed|canEvaluateSandboxServiceVehicle)\s*\(/],
  ["source and channel grants", /\bapprovedUses\b/],
  ["provider admission or accounting", /\b(?:reserveProviderCall|runMeteredMechanic)\s*\(/],
];
const hash = buffer => createHash("sha256").update(buffer).digest("hex");
for (const file of paths) {
  let content;
  try { content = readFileSync(file); } catch (error) { if (error.code === "ENOENT") continue; throw error; }
  const source = /\.[cm]?[jt]sx?$/.test(file);
  const body = source ? content.toString("utf8") : "";
  const deps = new Set(), external = new Set(), data = new Set();
  if (source) {
    const info = ts.preProcessFile(body, true, true);
    for (const {fileName} of info.importedFiles) {
      const target = resolve(file, fileName);
      if (target) deps.add(target);
      else if (!fileName.startsWith(".") && !fileName.startsWith("@/")) external.add(fileName);
    }
    for (const [token] of body.matchAll(/\b[A-Za-z]\w*\b/g)) if (modelNames.has(token)) data.add(modelNames.get(token));
  }
  for (const dep of deps) {
    if (!inbound.has(dep)) inbound.set(dep, []);
    inbound.get(dep).push(file);
  }
  files.set(file, {file, digest:hash(content), imports:[...deps].sort(), packages:[...external].sort(), possibleDataModels:[...data].sort(), securitySignals:securityChecks.filter(([,re]) => re.test(body)).map(([label]) => label)});
}
function upstream(start) {
  const seen = new Set([start]), queue=[start], routes=[], tests=[];
  for (let i=0;i<queue.length;i++) {
    const file = queue[i];
    if (isTest(file)) { tests.push(file); continue; }
    if (file.startsWith("app/api/") && isEntry(file)) routes.push(file);
    for (const dep of inbound.get(file) ?? []) if (!seen.has(dep)) { seen.add(dep); queue.push(dep); }
  }
  return {apiConsumers:routes.sort(), testConsumers:tests.sort()};
}
const counts = {}, components = [];
for (const record of files.values()) {
  const {file, digest, ...rest} = record;
  const normal = file.replace(/ 2(?=\/|\.)/g,"");
  const duplicate = normal !== file && files.get(normal)?.digest === digest ? normal : undefined;
  const callers = inbound.get(file) ?? [];
  let category = "infrastructure, data or build input", decision = "retain";
  if (duplicate) { category = "duplicate implementation"; decision = "review before removal"; }
  else if (isTest(file)) category = "test fixture or suite";
  else if (isEntry(file)) category = "production entry point";
  else if (file.startsWith("scripts/")) category = "offline operation or experiment";
  else if (/^modules\/.*\/(domain|application)\//.test(file) && callers.length) category = "reusable domain service";
  else if (/^(lib|modules|components|app)\//.test(file) && callers.length) category = "application component or adapter";
  else if (/^[^/]+\/.*\.[jt]sx?$/.test(file)) { category = "no observed static consumer"; decision = "verify framework, CLI and dynamic entry points"; }
  let assessment;
  if (duplicate) assessment = "duplicate implementation";
  else if (isTest(file) || file.startsWith("examples/")) assessment = "test or evaluation fixture";
  else if (isEntry(file)) assessment = "framework entry point; runtime policy applies";
  else if (/scripts\/(mechanic-transfer|ase-|mechanic-model-lab)/.test(file)) assessment = "experimental capability";
  else if (file === "auth.ts" || /lib\/enterprise\/(recovery-agent-provider|recovery-provider-ledger)|modules\/vehicle-resolution\/application\/resolve-vehicle/.test(file)) assessment = "authoritative capability";
  else if (file.includes("army-manual-retrieval") || file.includes("sandbox-repositories")) assessment = "compatibility adapter";
  else if (category === "reusable domain service") assessment = category;
  else if (category === "no observed static consumer") assessment = "potential unused component; runtime verification required";
  else assessment = category;
  counts[category] = (counts[category] ?? 0)+1;
  components.push({file,tracked:tracked.has(file),category,assessment,decision,duplicate,relatedCopy:normal !== file && files.has(normal) ? normal : undefined,callers,...rest,...upstream(file)});
}
console.log(JSON.stringify({method:"Static import reachability includes type imports. Database names and security signals are lexical candidates. No signal does not imply public access. Framework dispatch, dynamic paths, scripts, external clients and actual execution require separate tracing.",counts,components}));
