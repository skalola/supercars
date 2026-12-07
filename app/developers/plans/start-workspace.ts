"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { startEnquiryPilot } from "@/lib/enterprise/parts-enquiries";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

export async function startEnterpriseWorkspace(formData: FormData) {
  const plan = findAgentPilotPlan(formData.get("plan"));
  if (!plan) redirect("/developers/plans");
  const session = await auth();
  if (!session?.user?.id) redirect(`/developers/plans?plan=${plan.id}`);
  const workspace = await startEnquiryPilot(session.user.id);
  redirect(`/developers/assistant?${new URLSearchParams({ organizationId: workspace.id })}`);
}
