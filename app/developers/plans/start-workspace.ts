"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { startEnquiryPilot } from "@/lib/enterprise/parts-enquiries";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

import { findSetupProfile, workspaceSetupPath } from "@/modules/enterprise/domain/workspace-setup";

export async function startEnterpriseWorkspace(formData: FormData) {
  const plan = findAgentPilotPlan(formData.get("plan"));
  if (!plan) redirect(enterprisePilotPath(undefined));
  const session = await auth();
  if (!session?.user?.id) redirect(enterprisePilotPath(plan));
  const workspace = await startEnquiryPilot(session.user.id);
  redirect(workspaceSetupPath(workspace.id, findSetupProfile(formData.get("partner"))));
}
