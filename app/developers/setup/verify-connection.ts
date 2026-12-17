"use server";

import { auth } from "@/auth";
import { verifyPilotConnection } from "@/lib/enterprise/verify-pilot-connection";
import type { QuickstartWorkflow } from "@/modules/enterprise/domain/workspace-connection";

export async function verifyServerConnection(organizationId: string, workflow: QuickstartWorkflow, requestId: string, keyId: string) {
  const userId = (await auth())?.user?.id;
  if (!userId) return null;
  return verifyPilotConnection(userId, organizationId, workflow, requestId, keyId);
}
