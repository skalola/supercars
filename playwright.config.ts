import { defineConfig, devices } from "@playwright/test";
import { getE2eEnvironment } from "./tests/e2e/environment";

const { baseUrl, env, hostname, port } = getE2eEnvironment();
const executablePath = process.env.E2E_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  outputDir: "tests/e2e/.artifacts/results",
  reporter: [["list"], ["html", { outputFolder: "tests/e2e/.artifacts/report", open: "never" }]],
  use: {
    baseURL: baseUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "block",
  },
  projects: [{
    name: "chromium",
    use: {
      ...devices["Desktop Chrome"],
      ...(executablePath ? { launchOptions: { executablePath } } : {}),
    },
  }],
  webServer: {
    command: `npm run start -- --hostname ${hostname} --port ${port}`,
    url: `${baseUrl}/login`,
    env,
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1" && !process.env.CI,
    timeout: 90_000,
  },
});
