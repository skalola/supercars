import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { closeSync, fsyncSync, openSync, readFileSync, writeSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { SANDBOX_MAX_REQUESTS_PER_WINDOW } from "../../modules/enterprise/domain/sandbox-policy";
import { rollingTokenRetry } from "../../modules/demand-recovery/domain/recovery-ai-quota";
import { chromium, type Browser, type Page } from "@playwright/test";
import { hashEnterpriseApiSecret } from "../../lib/enterprise/api-credentials";
import { fixtureDatabase, PASSWORD, seedE2eFixtures, USERS } from "../../tests/e2e/fixtures";
import { getE2eEnvironment } from "../../tests/e2e/environment";
import { z } from "zod";
import { ownsEvaluationListener } from "./evaluation-listener.mjs";

const hash = (bytes: string | Buffer) => createHash("sha256").update(bytes).digest("hex");
const questions = z
  .array(
    z.strictObject({
      domain: z.string().regex(/^A[1-8]$/),
      question: z.string().min(1),
      followUp: z.string().min(1).max(500).optional(),
      reference: z.string().min(1),
    }),
  )
  .min(1).max(64);
// Evaluate a clean export of the committed application. The build ID separately identifies its bundle.
function verifyCandidate(directory: string, commit: string) {
  assert.match(commit, /^[0-9a-f]{40}$/);
  const entries = execFileSync("git", ["ls-tree", "-rz", commit], {
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
  for (const entry of entries) {
    const match = /^\d+ blob ([0-9a-f]{40})\t([\s\S]+)$/.exec(entry);
    if (!match) throw Error("Unsupported candidate entry");
    const bytes = readFileSync(resolve(directory, match[2]));
    const blob = createHash("sha1")
      .update("blob " + bytes.length + "\0")
      .update(bytes)
      .digest("hex");
    assert.equal(blob, match[1], "Candidate differs from the sealed revision at " + match[2]);
  }
}

async function askOwner(page: Page, prompt: string, continuing = false) {
  const newChat = page.getByRole("button", { name: "New chat" });
  if (!continuing && await newChat.isVisible()) await newChat.click();
  const composer = page.getByRole("textbox", { name: continuing ? "Message the Mechanic Assistant" : "What’s happening with your car?" });
  const previous = continuing ? await page.getByRole("region", { name: "Mechanic guidance" }).count() : 0;
  await composer.fill(prompt);
  await page.getByRole("button", { name: "Send message" }).click();
  const replies = page.getByRole("region", { name: "Mechanic guidance" });
  await replies.nth(previous).waitFor();
  await page.waitForLoadState("networkidle", { timeout: 120000 });
  await page
    .getByText("Reviewing the symptoms…", { exact: true })
    .waitFor({ state: "hidden", timeout: 120000 });
  return {
    text: await replies.last().innerText(),
    sources: await replies.last()
      .locator("details a")
      .evaluateAll((links) => links.map((a) => ({ label: a.textContent, href: a.getAttribute("href") }))),
  };
}

async function main() {
  const [formDir, candidateDir, receipt, option] = process.argv.slice(2);
  const development = option === "--development";
  assert.ok(option === undefined || option === "--normal-only" || development, "Unknown capture option");
  if (!formDir || !candidateDir || !receipt)
    throw Error("Supply a sealed form directory, built candidate directory and new receipt path");
  const { databaseUrl, baseUrl, hostname, port, env } = getE2eEnvironment();
  assert.equal(new URL(databaseUrl).hostname, "127.0.0.1");
  const hostedKey = process.env.SCD_GROQ_QUALIFICATION_KEY;
  const localModel = process.env.COGNITIVE_LOCAL_MODEL;
  const executableKnowledge = process.env.MECHANIC_EXECUTABLE_KNOWLEDGE === "1" ? "1" : "0";
  assert.ok(hostedKey ? option === "--normal-only" : localModel, "Hosted qualification requires the normal-only development mode");
  const seal = JSON.parse(readFileSync(resolve(formDir, "seal.json"), "utf8"));
  const bytes = readFileSync(resolve(formDir, "questions.json"));
  assert.equal(hash(bytes), seal.questionsSha256);
  const form = questions.parse(JSON.parse(bytes.toString()));
  if (development) assert.ok(form.length <= SANDBOX_MAX_REQUESTS_PER_WINDOW, "Partition development items within the sandbox quota");
  else assert.equal(form.length, 8);
  assert.equal(new Set(form.map((q) => q.domain)).size, 8);
  assert.equal(new Set(form.map(q => q.question)).size, form.length);
  for (const item of form) assert.ok(("Reference: " + item.reference + "\n" + item.question).length <= 500);
  verifyCandidate(candidateDir, seal.applicationCommit);
  const buildId = readFileSync(resolve(candidateDir, ".next/BUILD_ID"), "utf8").trim();
  const org = randomUUID(),
    keyId = randomUUID(),
    secret = randomBytes(24).toString("hex");
  const db = fixtureDatabase();
  let browser: Browser | undefined, server: ReturnType<typeof spawn> | undefined, fd: number | undefined;
  function record(row: unknown) {
    writeSync(fd!, JSON.stringify(row) + "\n");
    fsyncSync(fd!);
  }
  try {
    await seedE2eFixtures();
    const grants = await db.mechanicAssertion.findMany({
      where: { status: "PUBLISHED", source: { active: true, organizationId: null } },
      orderBy: { id: "asc" },
      select: {
        id: true,
        digest: true,
        uses: true,
        scope: true,
        source: { select: { code: true, revision: true, approvedUses: true } },
      },
    });
    if (!grants.some((g) => g.source.code === "scd-civilian-principles"))
      throw Error("Missing published principle edition");
    const operation = "mechanic.engineering.review";
    await db.enterpriseOrganization.create({
      data: { id: org, slug: org, name: "Isolated blind assessment", partnerType: "SERVICE_SHOP" },
    });
    await db.enterpriseEntitlement.create({
      data: { organizationId: org, environment: "test", operation, startsAt: new Date(0) },
    });
    await db.enterpriseQuotaPolicy.create({
      data: { organizationId: org, environment: "test", operation, windowSeconds: 3600, requestLimit: 32 },
    });
    await db.enterpriseApiCredential.create({
      data: {
        organizationId: org,
        environment: "test",
        status: "ACTIVE",
        keyId,
        name: "Form capture",
        secretHash: hashEnterpriseApiSecret(secret),
        scopes: ["mechanic:read"],
        manufacturerSlugs: ["ferrari"],
      },
    });
    await db.model.upsert({
      where: { makeId_slug: { makeId: "e2e-ferrari", slug: "f430" } },
      create: { makeId: "e2e-ferrari", slug: "f430", name: "F430" },
      update: {},
    });
    if (
      await fetch(baseUrl, { signal: AbortSignal.timeout(500) }).then(
        () => true,
        () => false,
      )
    )
      throw Error("Port already in use");
    const listenerNonce = randomUUID();
    server = spawn(
      process.execPath,
      [
        "--require",
        resolve("scripts/mechanic-transfer/local-inference-transport.cjs"),
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        hostname,
        "--port",
        String(port),
      ],
      {
        cwd: resolve(candidateDir),
        stdio: "inherit",
        env: {
          ...process.env,
          ...env,
          GROQ_API_KEY: hostedKey || "offline-intercept-only",
          GROQ_MODEL: "openai/gpt-oss-20b",
          SCD_EVALUATION_LISTENER_NONCE: listenerNonce,
          MECHANIC_KNOWLEDGE_GRAPH: "1",
          MECHANIC_EXECUTABLE_KNOWLEDGE: executableKnowledge,
          MECHANIC_PROCEDURAL_REUSE: "1",
          MECHANIC_PROVIDER_ORGANIZATIONS: org,
          MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID: org,
          RECOVERY_AI_PROSPECT_USER_DAILY_RUNS: "100",
          RECOVERY_AI_PROSPECT_ORG_DAILY_RUNS: "100",
          RECOVERY_AI_MAX_DAILY_RUNS: "100",
          RECOVERY_AI_MAX_TOKENS_PER_MINUTE: hostedKey ? "7000" : "100000",
        },
      },
    );
    for (let i = 0; i < 120; i++) {
      if (server.exitCode !== null) throw Error("Candidate server exited");
      if (await ownsEvaluationListener(baseUrl, listenerNonce).catch(() => false))
        break;
      await delay(250);
    }
    assert.ok(await ownsEvaluationListener(baseUrl, listenerNonce), "The current evaluation process does not own the listener");
    browser = await chromium.launch();
    const page = await browser.newPage({ baseURL: baseUrl });
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === baseUrl ? route.continue() : route.abort(),
    );
    await page.goto("/login?returnTo=%2Fmechanic");
    await page.getByRole("textbox", { name: "Username or email" }).fill(USERS.owner.email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/mechanic");
    await page.waitForLoadState("networkidle");
    const actor = await page.request.get("/api/auth/session");
    assert.equal((await actor.json()).user.id, USERS.owner.id);
    // Exercise the authenticated answer surface on a previously published regression
    // before exposing any sealed question. Each scored owner inquiry starts a new conversation.
    const preflight = await askOwner(
      page,
      "A bench blower has 7500 mV across it while drawing 2 A. What electrical power does it absorb?",
    );
    const calibrationCorrect = /15\s*(?:W\b|watts)/i.test(preflight.text);
    if (!option) assert.ok(calibrationCorrect, "Existing form calibration failed");
    else assert.ok(preflight.text.trim(), "The authenticated owner surface returned no response");
    const calibration = await db.enterpriseRecoveryAgentRun.findFirst({
      where: { organizationId: org, providerRequests: { gt: 0 } },
      select: { providerRequests: true, promptTokens: true, completionTokens: true },
    });
    fd = openSync(receipt, "wx", 0o600);
    record({
      kind: "start",
      startedAt: new Date().toISOString(),
      applicationCommit: seal.applicationCommit,
      buildId,
      calibration,
      calibrationCorrect,
      questionsSha256: hash(bytes),
      keyCommitment: seal.keySha256,
      model: hostedKey ? "Groq openai/gpt-oss-20b" : "Apple SystemLanguageModel (loopback test transport)",
      driverSha256: hostedKey ? null : hash(readFileSync(localModel!)),
      knowledgeSha256: hash(JSON.stringify(grants)),
      features: { knowledgeGraph: true, executableKnowledge: executableKnowledge === "1", proceduralReuse: true },
      publishedAssertions: grants.length,
    });
    const readRuns = () =>
      db.enterpriseRecoveryAgentRun.findMany({
        where: { organizationId: org },
        select: {
          id: true,
          status: true,
          providerRequests: true,
          promptTokens: true,
          completionTokens: true,
          reservedTokens: true,
          completedAt: true,
          retryAt: true,
          result: true,
          lastErrorCode: true,
        },
      });
    for (const arm of option ? ["normal"] : ["normal", "supplied"])
      for (const audience of ["OWNER", "SHOP"])
        for (const [index, item] of form.entries()) {
          const identity = development ? { developmentIndex: index } : {};
          assert.ok(await ownsEvaluationListener(baseUrl, listenerNonce), "Evaluation listener changed before the next first attempt");
          const prompt =
            arm === "normal" ? item.question : "Reference: " + item.reference + "\n" + item.question;
          const previous = await readRuns();
          if (hostedKey) {
            const now = new Date();
            const reset = rollingTokenRetry(previous.map(r => ({at:r.completedAt ?? now, tokens:r.reservedTokens})), 4900, 7000, now);
            const resume = Math.max(reset?.getTime() ?? 0, ...previous.map(r => r.retryAt?.getTime() ?? 0));
            if (resume > now.getTime()) await delay(resume - now.getTime());
          }
          const prior = new Set(previous.map(r => r.id));
          record({ kind: "attempt", arm, audience, ...identity, domain: item.domain });
          const start = performance.now();
          let reply;
          let initialOwnerReply: Awaited<ReturnType<typeof askOwner>> | undefined;
          if (audience === "OWNER") {
            reply = await askOwner(page, prompt);
            if (item.followUp) {
              initialOwnerReply = reply;
              reply = await askOwner(page, item.followUp, true);
            }
          }
          else {
            const response = await page.request.post("/api/v1/intelligence/evaluate", {
              headers: {
                Authorization: "Bearer scd_test." + keyId + "." + secret,
                "Idempotency-Key": randomUUID(),
              },
              data: {
                product: "MECHANIC",
                vehicle: { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 },
                input: { mode: "ENGINEERING_INQUIRY", inquiry: prompt, followUp: item.followUp },
              },
              timeout: 120000,
            });
            const body = await response.json();
            reply = {
              httpStatus: response.status(),
              result: body.data?.result,
              usageUnits: body.usage?.units,
              error: body.error?.code,
            };
          }
          const ms = Math.round(performance.now() - start);
          const runs = (await readRuns())
            .filter((r) => !prior.has(r.id))
            .map(({ result, ...r }) => ({
              ...r,
              trace:
                result && typeof result === "object" && !Array.isArray(result) ? result.reasoningTrace : null,
            }));
          record({ kind: "reply", arm, audience, ...identity, domain: item.domain, reply, ...(initialOwnerReply && { initialOwnerReply }), ms, runs });
        }
    record({ kind: "end", completedAt: new Date().toISOString() });
  } finally {
    if (fd !== undefined) closeSync(fd);
    await browser?.close();
    server?.kill();
    await db.enterpriseOrganization.deleteMany({ where: { id: org } });
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
