"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth/return-to";
import { getSharedSessionCookie } from "@/lib/auth/session-config";
import { DEVELOPER_ORIGIN, isDeveloperHostname } from "@/lib/developer-host";
import { canPurchaseAgentPlan, getAgentBillingAccount, openAgentBillingPortal, scheduleAgentUpgrade, startAgentCheckout } from "@/lib/enterprise/agent-billing";
import { agentCheckoutEnabled } from "@/lib/enterprise/agent-billing-stripe";
import { reportServerError } from "@/lib/observability/error-reporting";
import { agentBillingPath, agentCheckoutIntentCookie, agentCheckoutPath, findAgentPilotPlan, type AgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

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
  let destination: string;
  try {
    await scheduleAgentUpgrade(user.id, plan);
    destination = billingStatus("upgrade-scheduled");
  } catch (error) {
    reportServerError(error, { route: "/developers/billing" });
    destination = billingStatus("unavailable", plan);
  }
  redirect(destination);
}

export async function openAgentCheckout(_previous: { error: string } | null, form: FormData) {
  const plan = findAgentPilotPlan(form.get("plan"));
  if (!plan) return { error: "Choose a valid plan to continue." };
  if (!agentCheckoutEnabled()) return { error: "Online checkout is currently unavailable." };

  const cookieStore = await cookies();
  const resuming = form.get("resume") === "yes";
  if (resuming && cookieStore.get(agentCheckoutIntentCookie)?.value !== plan.id) {
    return { error: "This checkout request expired. Choose a plan again from pricing." };
  }
  const cookieOptions = getSharedSessionCookie(process.env)?.options ?? { httpOnly: true, sameSite: "lax" as const, path: "/" };
  const user = (await auth())?.user;
  if (!user?.id) {
    cookieStore.set(agentCheckoutIntentCookie, plan.id, { ...cookieOptions, maxAge: 900 });
    redirect(loginHref(agentCheckoutPath(plan)));
  }
  if (!user.email) return { error: "Add an email address to your account to continue to Stripe." };

  let destination: string | null;
  try {
    const account = await getAgentBillingAccount(user.id);
    if (account.pending) {
      destination = agentBillingPath(plan);
    } else {
      if (!canPurchaseAgentPlan(account.workspace?.id)) {
        return { error: "Your workspace needs company-data approval before checkout. Request a pilot to get started." };
      }
      destination = await startAgentCheckout({ id: user.id, email: user.email }, plan, await billingReturnUrl());
    }
  } catch (error) {
    reportServerError(error, { route: "/developers/checkout" });
    return { error: "Stripe Checkout couldn’t open. Try again in a moment." };
  }
  if (cookieStore.has(agentCheckoutIntentCookie)) cookieStore.set(agentCheckoutIntentCookie, "", { ...cookieOptions, maxAge: 0 });
  redirect(destination ?? billingStatus("checkout-return"));
}

export async function manageAgentBilling() {
  const paymentsHref = `${agentBillingPath()}?view=billing`;
  const userId = (await auth())?.user?.id;
  if (!userId) redirect(loginHref(paymentsHref));
  let destination: string;
  try {
    destination = await openAgentBillingPortal(userId, await billingReturnUrl());
  } catch (error) {
    reportServerError(error, { route: "/developers/billing" });
    destination = `${paymentsHref}&status=unavailable`;
  }
  redirect(destination);
}
