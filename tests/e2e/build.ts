import { execFileSync } from "node:child_process";
import { getE2eEnvironment } from "./environment";

// Build-time page reads must use the same isolated database as the browser suite.
const { env } = getE2eEnvironment();
execFileSync("npm", ["run", "build"], { env: { ...process.env, ...env }, stdio: "inherit" });
