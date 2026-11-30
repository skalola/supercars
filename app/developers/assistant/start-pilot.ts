"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { ensureAutomotiveDemo, ensureEnquirySample, startEnquiryPilot, updateEnquiryHistory } from "@/lib/enterprise/parts-enquiries";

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

export async function manageAssistantConversation(organizationId: string, id: string, action: "pin" | "unpin" | "delete") {
  const session = await auth();
  if (!session?.user?.id || typeof organizationId !== "string" || organizationId.length > 160
    || typeof id !== "string" || id.length > 160 || !["pin", "unpin", "delete"].includes(action)) return false;
  const updated = await updateEnquiryHistory({ organizationId, actorUserId: session.user.id }, id, action);
  if (updated) revalidatePath("/developers/assistant");
  return updated;
}


export async function prepareAssistantDemo(organizationId: string) {
  const session = await auth();
  if (!session?.user?.id || typeof organizationId !== "string" || organizationId.length > 160) throw new Error("Demo workspace is unavailable.");
  return (await ensureAutomotiveDemo({ actorUserId: session.user.id, organizationId })).id;
}
