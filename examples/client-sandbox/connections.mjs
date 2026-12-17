import { createHmac, randomBytes } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { escape } from "./workspaces.mjs";

export const expectedResults = {
  automaker: "RESOLVED",
  supplier: "VERIFIED_DIRECT_FIT",
  retailer: "VERIFIED_DIRECT_FIT",
  shop: "DUE",
};

export function connectionStore(file) {
  let stored = {};
  if (file) {
    try { stored = JSON.parse(readFileSync(file, "utf8")); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  const ticketKey = randomBytes(32);
  const sign = (client, end) => createHmac("sha256", ticketKey).update(`${client}:${end}`).digest("hex");
  return {
    get: client => stored[client] ?? {},
    update(client, changes) {
      const next = { ...stored, [client]: { ...stored[client], ...changes } };
      if (file) {
        const staged = file + "." + randomBytes(8).toString("hex");
        writeFileSync(staged, JSON.stringify(next, null, 2) + "\n", { mode: 0o600, flag: "wx" });
        renameSync(staged, file);
      }
      stored = next;
    },
    ticket(client) {
      const end = Date.now() + 10 * 60_000;
      return `${end}.${sign(client, end)}`;
    },
    accepts(client, ticket) {
      const [end, signature, extra] = (ticket ?? "").split(".");
      return extra === undefined && /^[0-9]{13}$/.test(end) && Number(end) > Date.now() && signature === sign(client, end);
    },
  };
}

export function verifyClientAgent(discoveryUrl, operation, authorization) {
  const agentFile = fileURLToPath(new URL("./partner-agent.mjs", import.meta.url));
  return new Promise((resolve, reject) => {
    const child = execFile(process.execPath, [agentFile, discoveryUrl, operation], {
      timeout: 8000, maxBuffer: 64 * 1024,
    }, (error, output) => {
      if (error) return reject(error);
      try { resolve(JSON.parse(output)); } catch (error) { reject(error); }
    });
    child.stdin.on("error", () => {});
    child.stdin.end(authorization);
  });
}

export async function readSetupForm(req) {
  const length = Number(req.headers["content-length"]);
  if (!Number.isInteger(length) || length < 0 || length > 2048
      || req.headers["content-type"]?.split(";", 1)[0] !== "application/x-www-form-urlencoded") return null;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}

function receipt(result) {
  if (!result) return "<p>Awaiting verification.</p>";
  const { status, detail, checkedAt } = result;
  return `<p role="status"><strong>${status === "VERIFIED" ? "Connected" : "Check failed"}</strong>
    · ${escape(detail)} · <time datetime="${escape(checkedAt)}">${escape(checkedAt)}</time></p>`;
}

export function renderConnections({ client, switching, origin, partnerOrigin, state, snippet, discoveryUrl, operation }) {
  const path = `/integrations/${client}`;
  return `<nav><a href="/integrations">All integrations</a></nav><h1>${escape(client === "automaker" ? "Vehicle manufacturer" : client === "dealer" ? "Dealer" : client === "supplier" ? "Parts supplier" : client === "retailer" ? "Parts retailer" : "Repair shop")}</h1>
${switching ? "<p>Approving this specialist replaces the active profile on the shared mock site. Install and pair again.</p>" : ""}
<section><h2>Website embed</h2>
${state.approvedOrigin === partnerOrigin
    ? `<p>Approved origin <code>${escape(partnerOrigin)}</code></p>
      ${state.installed ? "" : `<p>Copy this snippet and paste it into the mock site's installer.</p><pre aria-label="Widget snippet">${escape(snippet)}</pre>`}
      <p><a href="${partnerOrigin}">${state.installed ? "Open installed widget" : "Open mock site installer"}</a></p>
      ${state.installed && !state.widgetResult ? "<p>Open the widget and select <strong>Verify widget connection</strong>.</p>" : ""}
      ${receipt(state.widgetResult)}`
    : `<form method="post" action="${path}/approve"><label>Mock site origin <input name="origin" type="url" required maxlength="128"></label>
      <p>Enter <code>${escape(partnerOrigin)}</code></p><button>Approve mock site origin</button></form>`}
</section>
<section><h2>Paired agent</h2>
  ${state.approvedOrigin !== partnerOrigin ? "<p>Approve the mock site origin to make its sandbox agent available.</p>" :
    `<p>Pair the mock client agent to a scoped test credential and verify its first read-only capability.</p>
      <p><code>${escape(operation)}</code></p>
      ${state.agent ? `<details><summary>Connection settings</summary><p>Discovery URL <code>${escape(discoveryUrl)}</code></p><p>Credential: active sandbox key</p></details>` : ""}
      <form method="post" action="${path}/agent">${state.agent?.specialist ? "<p>Specialist sandbox workflows enabled.</p>" : '<label><input type="checkbox" name="specialist" value="yes"> Enable specialist conversation and simulated client workflows</label>'}<button>${state.agent ? "Verify paired agent again" : "Pair and verify mock agent"}</button></form>
      ${receipt(state.agentResult)}`}
</section><p><a href="${origin}/">Sandbox directory</a></p>`;
}
