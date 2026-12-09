import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth/return-to";
import { privateMetadata } from "@/lib/seo";
import { AgentCheckoutButton } from "@/components/enterprise-billing/AgentCheckoutButton";
import styles from "@/components/enterprise-billing/PartsBilling.module.css";
import { agentCheckoutIntentCookie, agentCheckoutPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

export const metadata = { ...privateMetadata, title: "Opening Stripe Checkout" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const plan = findAgentPilotPlan((await searchParams).plan);
  if (!plan || (await cookies()).get(agentCheckoutIntentCookie)?.value !== plan.id) redirect("/developers#pricing");
  if (!(await auth())?.user?.id) redirect(loginHref(agentCheckoutPath(plan)));

  return <main className={styles.workspace}>
    <h1>Opening Stripe Checkout</h1>
    <AgentCheckoutButton plan={{ id: plan.id, name: plan.name }} className={styles.button} cta="billing_resume_checkout" resume />
  </main>;
}
