import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { getE2eEnvironment } from "./environment";
import { seedE2eFixtures } from "./fixtures";

async function prepare() {
  const { env } = getE2eEnvironment();
  const require = createRequire(resolve("package.json"));
  execFileSync(process.execPath, [require.resolve("prisma/build/index.js"), "db", "push", "--skip-generate"], {
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  await seedE2eFixtures();
  console.log("Isolated E2E schema and synthetic fixtures are ready.");
}

prepare().catch((error) => {
  console.error(error instanceof Error ? error.message : "E2E setup failed.");
  process.exitCode = 1;
});
