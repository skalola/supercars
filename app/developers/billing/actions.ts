"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth/return-to";
import { DEVELOPER_ORIGIN, isDeveloperHostname } from "@/lib/developer-host";
import { openAgentBillingPortal, scheduleAgentUpgrade, startAgentCheckout } from "@/lib/enterprise/agent-billing";
import { reportServerError } from "@/lib/observability/error-reporting";
import { agentBillingPath, findAgentPilotPlan, type AgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

async function billingReturnUrl() {
  const host = (await headers()).get("host")?.toLowerCase() ?? "";
  if (host === "supercardash.com" || host === "www.supercardash.com" || host === "developers.supercardash.com") {
    return new URL("/billing", DEVELOPER_ORIGIN);
  }
  if (/^(localhost|developers\.localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    return new URL(isDeveloperHostname(host) ? "/billing" : agentBillingPath(), `http://${host}`);
  }
  const vercel = process.env.VERCEL_URL;
  if (vercel) return new URL(agentBillingPath(), `https://${vercel}`);
  return new URL(agentBillingPath(), process.env.NEXT_PUBLIC_APP_URL || DEVELOPER_ORIGIN);
}

function billingStatus(status: string, plan?: AgentPilotPlan) {
  const path = agentBillingPath(plan).split("#")[0];
  return `${path}${plan ? "&" : "?"}status=${status}${plan ? "#plans" : ""}`;
}

export async function changeAgentPlan(form: FormData) {
  const plan = findAgentPilotPlan(form.get("plan"));
  if (!plan) redirect(agentBillingPath());
  const user = (await auth())?.user;
  if (!user?.id || !user.email) redirect(loginHref(agentBillingPath(plan)));
  const action = form.get("intent");
  let destination: string | null;
  try {
    if (action === "upgrade") {
      await scheduleAgentUpgrade(user.id, plan);
      destination = billingStatus("upgrade-scheduled");
    } else if (action === "checkout") {
      destination = await startAgentCheckout({ id: user.id, email: user.email }, plan, await billingReturnUrl());
    } else {
      destination = billingStatus("unavailable", plan);
    }
  } catch (error) {
    reportServerError(error, { route: "/developers/billing" });
    destination = billingStatus("unavailable", plan);
  }
  redirect(destination ?? billingStatus("checkout-return"));
}

export async function manageAgentBilling() {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect(loginHref(agentBillingPath()));
  let destination: string;
  try {
    destination = await openAgentBillingPortal(userId, await billingReturnUrl());
  } catch (error) {
    reportServerError(error, { route: "/developers/billing" });
    destination = billingStatus("unavailable");
  }
  redirect(destination);
}
