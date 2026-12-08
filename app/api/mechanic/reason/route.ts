import { z } from "zod";
import { auth } from "@/auth";
import { RecoveryAgentRunError, runConsumerMechanicReasoning } from "@/lib/enterprise/recovery-agent-runs";
import { hasSameCredentialOrigin } from "@/lib/security/credential-origin";
import { CONSUMER_GUIDANCE_LIMIT } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { INVESTIGATION_REPORT_LIMIT } from "@/modules/mechanic-intelligence/domain/investigation-state";
import { readFactoryConfigurationProof } from "@/lib/mechanic-assistant/factory-configuration";

const payload = z.strictObject({
  observations: z.array(z.string().trim().min(1).max(CONSUMER_GUIDANCE_LIMIT)).min(1).max(INVESTIGATION_REPORT_LIMIT),
  factoryConfigurationProof: z.string().max(700).optional(),
});
const key = z.string().uuid();
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const reply = (body: object, status = 200) => Response.json(body, { status, headers });
  const organizationId = process.env.MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID?.trim();
  if (!organizationId || !process.env.GROQ_API_KEY?.trim()) return reply({ error: "REASONING_UNAVAILABLE" }, 503);
  if (!hasSameCredentialOrigin(request)) return reply({ error: "ORIGIN_NOT_ALLOWED" }, 403);
  const actorUserId = (await auth())?.user?.id;
  if (!actorUserId) return reply({ error: "AUTHENTICATION_REQUIRED" }, 401);
  const idempotencyKey = key.safeParse(request.headers.get("Idempotency-Key"));
  if (!idempotencyKey.success) return reply({ error: "INVALID_REQUEST" }, 400);
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > 8192) return reply({ error: "REQUEST_TOO_LARGE" }, 413);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return reply({ error: "INVALID_REQUEST" }, 400); }
  const parsed = payload.safeParse(raw);
  if (!parsed.success) return reply({ error: "INVALID_REQUEST" }, 400);
  try {
    const configuration = readFactoryConfigurationProof(parsed.data.factoryConfigurationProof, parsed.data.observations);
    const run = await runConsumerMechanicReasoning({ organizationId, actorUserId, idempotencyKey: idempotencyKey.data }, parsed.data.observations, configuration);
    const result = run?.result;
    if (result && typeof result === "object" && !Array.isArray(result)) {
      const trace = result.reasoningTrace;
      const withheld = trace && typeof trace === "object" && !Array.isArray(trace) &&
        ["MISSING_EVIDENCE", "INVALID_ENGINEERING", "REJECTED_GOVERNED_CLAIM"].includes(String(trace.status));
      return result.decision === "REASONED"
        ? reply({ decision: "REASONED", guidance: result.guidance, runId: run?.runId })
        : reply({ decision: result.decision === "FALLBACK" && !withheld ? "FALLBACK" : "DETERMINISTIC" });
    }
    return reply({ decision: "DETERMINISTIC" });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) {
      const retryAfter = error.retryAt ? String(Math.max(1, Math.ceil((error.retryAt.getTime() - Date.now()) / 1000))) : undefined;
      return Response.json({ error: error.code }, { status: error.status, headers: { ...headers, ...(retryAfter ? { "Retry-After": retryAfter } : {}) } });
    }
    throw error;
  }
}
