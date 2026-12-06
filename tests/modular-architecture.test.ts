import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

type Baseline = {
  directPrismaImports: {
    actions: number;
    routes: number;
    pages: number;
    components: number;
    otherAppFiles: number;
  };
  vehiclePageLineLimits: Record<string, number>;
  largeFileThreshold: number;
  largeFiles: string[];
  componentPrismaExceptions: string[];
};

const root = resolve(".");
const baseline = JSON.parse(
  readFileSync(resolve("docs/modularity-baseline.json"), "utf8"),
) as Baseline;
const sourceFiles = ["app", "components", "lib", "modules"]
  .flatMap((directory) => collectSourceFiles(resolve(directory)));

test("delivery-layer Prisma coupling cannot increase", () => {
  const counts = {
    actions: 0,
    routes: 0,
    pages: 0,
    components: 0,
    otherAppFiles: 0,
  };

  for (const absolutePath of sourceFiles.filter(importsPrisma)) {
    const path = relative(root, absolutePath);
    if (path.startsWith("app/actions/")) counts.actions += 1;
    else if (path.startsWith("components/")) counts.components += 1;
    else if (path.endsWith("/route.ts")) counts.routes += 1;
    else if (path.endsWith("/page.tsx")) counts.pages += 1;
    else if (path.startsWith("app/")) counts.otherAppFiles += 1;
  }

  for (const key of Object.keys(counts) as Array<keyof typeof counts>) {
    assert.ok(
      counts[key] <= baseline.directPrismaImports[key],
      `${key} Prisma imports increased from ${baseline.directPrismaImports[key]} to ${counts[key]}`,
    );
  }
});

test("React components cannot introduce persistence access", () => {
  const componentImports = sourceFiles
    .filter((file) => relative(root, file).startsWith("components/"))
    .filter(importsPrisma)
    .map((file) => relative(root, file))
    .sort();
  assert.deepEqual(componentImports, [...baseline.componentPrismaExceptions].sort());
});

test("module persistence adapters stay in infrastructure layers", () => {
  const violations = sourceFiles
    .filter((file) => relative(root, file).startsWith("modules/"))
    .filter(importsPrisma)
    .map((file) => relative(root, file))
    .filter((path) => !path.includes("/infrastructure/"));
  assert.deepEqual(violations, []);
});

test("new production files cannot cross the large-file threshold", () => {
  const allowed = new Set(baseline.largeFiles);
  const unexpected = sourceFiles
    .map((file) => ({ path: relative(root, file), lines: lineCount(file) }))
    .filter(({ path, lines }) => lines > baseline.largeFileThreshold && !allowed.has(path));
  assert.deepEqual(unexpected, []);
});

test("vehicle route controllers cannot grow during loader extraction", () => {
  for (const [path, limit] of Object.entries(baseline.vehiclePageLineLimits)) {
    assert.ok(lineCount(resolve(path)) <= limit, `${path} exceeds its ${limit}-line baseline`);
  }
});

function importsPrisma(path: string) {
  const source = readFileSync(path, "utf8");
  return source.includes("@/lib/prisma") || source.includes("@prisma/client");
}

function lineCount(path: string) {
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  return lines.at(-1) === "" ? lines.length - 1 : lines.length;
}

function collectSourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(directory)) {
    if (name.includes(" 2.")) continue;
    const path = join(directory, name);
    if (statSync(path).isDirectory()) files.push(...collectSourceFiles(path));
    else if ([".ts", ".tsx"].includes(extname(name))) files.push(path);
  }
  return files;
}

test("hosted Groq requests share one transport and automotive domains stay independent of the UI", () => {
  const transports: string[] = [];
  const uiDependencies: string[] = [];
  for (const file of sourceFiles) {
    const path = relative(root, file);
    const source = readFileSync(file, "utf8");
    if (source.includes("api.groq.com")) transports.push(path);
    if (/^modules\/(mechanic-intelligence|intelligence-orchestration|vehicle-resolution)\/domain\//.test(path)
      && /(?:from\s+|import\()['"]@\/(?:app|components)\//.test(source)) uiDependencies.push(path);
  }
  assert.deepEqual(transports, ["lib/enterprise/recovery-agent-provider.ts"]);
  assert.deepEqual(uiDependencies, []);
});
