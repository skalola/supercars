import { z } from "zod";
import { auth } from "@/auth";
import { isCurrentAdmin } from "@/lib/auth/current-user";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { RecoveryAgentRunError, runMechanicProviderEvaluation } from "@/lib/enterprise/recovery-agent-runs";
import { hasSameCredentialOrigin } from "@/lib/security/credential-origin";
import { CONSUMER_GUIDANCE_LIMIT } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { MECHANIC_EVIDENCE_ARMS } from "@/lib/mechanic-assistant/evaluate-provider-trial";

import { captureReview, noteReview, reviewActuatorInput } from "@/modules/mechanic-intelligence/application/review-actuator-input";

const observation = z.string().trim().min(1).max(CONSUMER_GUIDANCE_LIMIT);
const requestFields = { organizationId: z.string().trim().min(1).max(128), message: observation };
const requestSchema = z.union([
  z.strictObject(requestFields),
  captureReview.extend({ organizationId: requestFields.organizationId }),
  noteReview.extend({ organizationId: requestFields.organizationId }),
  z.strictObject({
    ...requestFields, mode: z.literal("REASONING"), observations: z.array(observation).max(2).optional(),
    evidenceArm: z.enum(MECHANIC_EVIDENCE_ARMS).optional(),
  }),
]);
const keySchema = z.string().trim().min(1).max(160);
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const reject = (error: string, status: number) => Response.json({ error }, { status, headers });
  if (process.env.MECHANIC_PROVIDER_EVALUATION_ENABLED !== "true" || process.env.VERCEL_ENV === "production") return reject("NOT_FOUND", 404);
  if (!hasSameCredentialOrigin(request)) return reject("ORIGIN_NOT_ALLOWED", 403);
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return reject("AUTHENTICATION_REQUIRED", 401);
  if (!(await isCurrentAdmin(userId))) return reject("ADMIN_REQUIRED", 403);
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 4_096) return reject("REQUEST_TOO_LARGE", 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return reject("INVALID_REQUEST", 400); }
  const parsed = requestSchema.safeParse(body);
  const key = keySchema.safeParse(request.headers.get("Idempotency-Key"));
  if (!parsed.success || !key.success) return reject("INVALID_REQUEST", 400);
  if (!(await getPartnerImportMembership(userId, parsed.data.organizationId))) return reject("ORGANIZATION_ACCESS_DENIED", 403);
  if ("mode" in parsed.data && (parsed.data.mode === "ACTUATOR_CAPTURE" || parsed.data.mode === "ACTUATOR_NOTE")) {
    return Response.json(reviewActuatorInput(parsed.data), { headers });
  }
  try {
    const evaluation = await runMechanicProviderEvaluation({ ...parsed.data, actorUserId: userId, idempotencyKey: key.data });
    return Response.json(evaluation, { headers });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) {
      const retryHeader = error.retryAt ? { "Retry-After": String(Math.max(1, Math.ceil((error.retryAt.getTime() - Date.now()) / 1000))) } : undefined;
      return Response.json({ error: error.code }, { status: error.status, headers: { ...headers, ...retryHeader } });
    }
    throw error;
  }
}
