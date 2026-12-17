import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startSandbox, sandboxTransport } from "./server.mjs";

const firstOperation = {
  automaker: "resolve_vehicle",
  supplier: "lookup_application",
  retailer: "find_parts",
  shop: "preview_maintenance",
};
const [client] = process.argv.slice(2);
if (!Object.hasOwn(firstOperation, client)) {
  console.error("Usage: node --import tsx examples/client-sandbox/onboard-partner.mjs <automaker|supplier|retailer|shop>");
  process.exitCode = 2;
} else {
  const sandbox = await startSandbox(0, { ...sandboxTransport(), blank: true });
  try {
    const { discoveryUrl, agentAuthorization } = sandbox.onboarding.register(client, sandbox.partnerOrigins[client]);
    const agentFile = fileURLToPath(new URL("./partner-agent.mjs", import.meta.url));
    const child = spawn(process.execPath, [agentFile, discoveryUrl, firstOperation[client]], {
      stdio: ["pipe", "inherit", "inherit"],
    });
    child.stdin.on("error", () => {}); // The child exit reports an early failure.
    child.stdin.end(agentAuthorization);
    const code = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("close", resolve);
    });
    process.exitCode = code ?? 1;
  } finally {
    await sandbox.close();
  }
}
