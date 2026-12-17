"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { startEnquiryPilot } from "@/lib/enterprise/parts-enquiries";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

import { findSetupProfile, workspaceSetupPath } from "@/modules/enterprise/domain/workspace-setup";

export async function startEnterpriseWorkspace(formData: FormData) {
  const plan = findAgentPilotPlan(formData.get("plan"));
  if (!plan) redirect(enterprisePilotPath(undefined));
  // The existing parts assistant signup has no profile picker.
  const directParts = formData.get("destination") === "parts" && !formData.has("partner");
  const profile = directParts ? "parts-retailers" : findSetupProfile(formData.get("partner"));
  if (!profile) redirect(`/developers/setup?plan=${plan.id}`);
  const session = await auth();
  if (!session?.user?.id) redirect(`/developers/setup?plan=${plan.id}&partner=${profile}`);
  const workspace = await startEnquiryPilot(session.user.id, {profile, planId:plan.id});
  if (directParts) redirect("/developers/assistant?" + new URLSearchParams({organizationId:workspace.id}));
  redirect(workspaceSetupPath(workspace.id, profile));
}
