"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { ensureEnquirySample, startEnquiryPilot } from "@/lib/enterprise/parts-enquiries";

export async function startPilot() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Sign in to start a pilot.");
  await startEnquiryPilot(session.user.id);
  revalidatePath("/developers/assistant");
}

export async function activateAssistantSample(organizationId: string, refresh = false) {
  const session = await auth();
  if (!session?.user?.id || typeof organizationId !== "string" || organizationId.length > 160) throw new Error("Sample workspace is unavailable.");
  const revision = await ensureEnquirySample({ actorUserId: session.user.id, organizationId }, refresh === true);
  revalidatePath("/developers/assistant");
  return revision.id;
}
