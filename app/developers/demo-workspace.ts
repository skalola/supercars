"use server";
import { auth } from "@/auth";
import { startEnquiryPilot, ensureAutomotiveDemo } from "@/lib/enterprise/parts-enquiries";

// Invoked only after a visitor chooses to run a live sample in their own workspace.
export async function openSampleWorkspace() {
  const userId = (await auth())?.user?.id;
  if (!userId) return null;
  const organization = await startEnquiryPilot(userId);
  const revision = await ensureAutomotiveDemo({ actorUserId: userId, organizationId: organization.id });
  return { organizationId: organization.id, datasetRevisionId: revision.id };
}
