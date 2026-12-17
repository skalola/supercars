import { execFileSync } from "node:child_process";
import { getE2eEnvironment } from "./environment";
import { seedE2eFixtures } from "./fixtures";

// The maker pages are statically generated from catalog data. Seed the
// disposable loopback database before those reads, even on a fresh checkout.
async function build() {
  const { env } = getE2eEnvironment();
  await seedE2eFixtures();
  execFileSync("npm", ["run", "build"], { env: { ...process.env, ...env }, stdio: "inherit" });
}
build().catch(error => { console.error(error); process.exitCode = 1; });
