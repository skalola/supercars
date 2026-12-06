import { publicPathExercises } from "@/modules/mechanic-intelligence/domain/loaded-path-experience";
import { directUnitConversion } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import { z } from "zod";
import { auth } from "@/auth";
import { isCurrentAdmin } from "@/lib/auth/current-user";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { RecoveryAgentRunError, runAdaptiveProviderPilot, runMechanicProviderEvaluation } from "@/lib/enterprise/recovery-agent-runs";
import { hasSameCredentialOrigin } from "@/lib/security/credential-origin";
import { CONSUMER_GUIDANCE_LIMIT } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { MECHANIC_EVIDENCE_ARMS } from "@/lib/mechanic-assistant/evaluate-provider-trial";

import { AdaptiveConfigurationError, adaptiveReplayInput, replayAdaptiveCase } from "@/modules/mechanic-intelligence/application/adaptive-replay";
import { captureReview, noteReview, reviewActuatorInput } from "@/modules/mechanic-intelligence/application/review-actuator-input";

const observation = z.string().trim().min(1).max(CONSUMER_GUIDANCE_LIMIT);
const requestFields = { organizationId: z.string().trim().min(1).max(128), message: observation };
const requestSchema = z.union([
  z.strictObject(requestFields),
  z.strictObject({ organizationId:requestFields.organizationId, mode:z.literal("PUBLIC_LOADED_PATH_EXERCISE"),
    exercise:z.number().int().min(0).max(publicPathExercises.length - 1), audience:z.enum(["CONSUMER","SERVICE_SHOP"]) }),
  z.strictObject({ ...requestFields, mode:z.literal("PUBLIC_UNIT_EXERCISE"), audience:z.enum(["CONSUMER","SERVICE_SHOP"]) }),
  z.strictObject({ mode: z.literal("ADAPTIVE"), organizationId: requestFields.organizationId,
    executeProvider: z.boolean().default(false),
    investigation: adaptiveReplayInput.omit({ tenant: true, ownerVehicle: true }).extend({ audience: z.enum(["CONSUMER","SERVICE_SHOP"]) }) }),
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
    if ("mode" in parsed.data && parsed.data.mode === "PUBLIC_LOADED_PATH_EXERCISE") {
      const {organizationId, exercise, audience} = parsed.data;
      const result = await runAdaptiveProviderPilot({organizationId, actorUserId:userId, idempotencyKey:key.data},
        audience, [publicPathExercises[exercise]], "LOADED_PATH");
      return Response.json(result,{headers});
    }
    if ("mode" in parsed.data && parsed.data.mode === "PUBLIC_UNIT_EXERCISE") {
      const {message, organizationId, audience} = parsed.data;
      if (!directUnitConversion([message])) return reject("STANDALONE_PUBLIC_UNIT_EXERCISE_REQUIRED",422);
      const result = await runAdaptiveProviderPilot({organizationId,actorUserId:userId,idempotencyKey:key.data},audience,[message],true);
      return Response.json(result,{headers});
    }
    if ("mode" in parsed.data && parsed.data.mode === "ADAPTIVE") {
      const { investigation, organizationId, executeProvider } = parsed.data;
      const tenant = investigation.audience === "CONSUMER" ? null : organizationId;
      const replay = await replayAdaptiveCase({ ...investigation, tenant });
      const provider = executeProvider && replay.assessment.mode === "BOUNDED_PROVIDER"
        ? await runAdaptiveProviderPilot({ organizationId, actorUserId: userId, idempotencyKey: key.data }, investigation.audience, investigation.messages)
        : undefined;
      return Response.json({ ...replay, provider }, { headers });
    }
    const evaluation = await runMechanicProviderEvaluation({ ...parsed.data, actorUserId: userId, idempotencyKey: key.data });
    return Response.json(evaluation, { headers });
  } catch (error) {
    if (error instanceof AdaptiveConfigurationError) return reject("CONFIGURATION_UNAVAILABLE", 422);
    if (error instanceof RecoveryAgentRunError) {
      const retryHeader = error.retryAt ? { "Retry-After": String(Math.max(1, Math.ceil((error.retryAt.getTime() - Date.now()) / 1000))) } : undefined;
      return Response.json({ error: error.code }, { status: error.status, headers: { ...headers, ...retryHeader } });
    }
    throw error;
  }
}
