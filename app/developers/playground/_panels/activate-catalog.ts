"use server";

import { apiConsoleHref } from "@/lib/developer-console-path";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { activateCompanyCatalog } from "@/lib/enterprise/parts-enquiries";
import { RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";

export async function setCompanyCatalog(form: FormData) {
  const session = await auth();
  if (!session?.user?.id) redirect("https://supercardash.com/login");
  const organizationId = form.get("organizationId");
  const datasetRevisionId = form.get("datasetRevisionId");
  if (typeof organizationId !== "string" || typeof datasetRevisionId !== "string" || organizationId.length > 160 || datasetRevisionId.length > 160) redirect(apiConsoleHref("catalog", { catalog: "invalid" }));
  try {
    await activateCompanyCatalog({ organizationId, actorUserId: session.user.id }, datasetRevisionId);
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) redirect(apiConsoleHref("catalog", { catalog: "unavailable" }));
    throw error;
  }
  redirect(`/developers/assistant?${new URLSearchParams({ organizationId, datasetRevisionId })}`);
}
