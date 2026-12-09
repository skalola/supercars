"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth/return-to";
import { getSharedSessionCookie } from "@/lib/auth/session-config";
import { DEVELOPER_ORIGIN, isDeveloperHostname } from "@/lib/developer-host";
import { canPurchaseAgentPlan, getAgentBillingAccount, openAgentBillingPortal, scheduleAgentUpgrade, startAgentCheckout } from "@/lib/enterprise/agent-billing";
import { agentCheckoutEnabled, agentCheckoutPublishableKey } from "@/lib/enterprise/agent-billing-stripe";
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

export type EmbeddedAgentCheckout = { clientSecret: string; publishableKey: string; planName: string; returnUrl: string };
type AgentCheckoutResult = { error: string } | { checkout: EmbeddedAgentCheckout };

export async function openAgentCheckout(form: FormData): Promise<AgentCheckoutResult> {
  const plan = findAgentPilotPlan(form.get("plan"));
  if (!plan) return { error: "Choose a valid plan to continue." };
  const publishableKey = agentCheckoutPublishableKey();
  if (!publishableKey || !agentCheckoutEnabled()) return { error: "Online checkout is currently unavailable." };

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

  const returnUrl = await billingReturnUrl();
  returnUrl.searchParams.set("status", "checkout-return");
  let clientSecret: string | null = null;
  let pendingSubscription: boolean;
  try {
    const account = await getAgentBillingAccount(user.id);
    pendingSubscription = account.pending;
    if (!pendingSubscription) {
      if (!canPurchaseAgentPlan(account.workspace?.id)) {
        return { error: "This workspace needs company-data approval before live checkout. You can use the API sandbox while access is reviewed." };
      }
      clientSecret = await startAgentCheckout({ id: user.id, email: user.email }, plan, returnUrl);
    }
  } catch (error) {
    reportServerError(error, { route: "/developers/checkout" });
    return { error: "Stripe Checkout couldn’t open. Try again in a moment." };
  }
  // Keep the intent on the resume page so buyers can close the dialog and try again.
  if (!resuming && cookieStore.has(agentCheckoutIntentCookie)) cookieStore.set(agentCheckoutIntentCookie, "", { ...cookieOptions, maxAge: 0 });
  if (pendingSubscription) redirect(agentBillingPath(plan));
  if (!clientSecret) redirect(billingStatus("checkout-return"));
  return { checkout: { clientSecret, publishableKey, planName: plan.name, returnUrl: returnUrl.href } };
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
