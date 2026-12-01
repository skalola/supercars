"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { recordPartsBillingWaiver } from "@/lib/enterprise/parts-billing";

export async function recordShadowWaiver(
  organization: { id: string; slug: string },
  month: string,
  runId: string,
  formData: FormData,
) {
  const session = await requireAdmin();
  const params = new URLSearchParams({ organization: organization.slug, month, runId });
  const reason = formData.get("reason");
  try {
    await recordPartsBillingWaiver({
      organizationId: organization.id,
      runId,
      operator: session.user.id,
      reason: typeof reason === "string" ? reason : "",
    });
    params.set("notice", "recorded");
  } catch {
    params.set("notice", "failed");
  }
  redirect(`/admin/parts-billing?${params}#settlements`);
}
