import { requireAdmin } from "@/lib/admin/auth";
import { getRecoveryUsageDiagnostics } from "@/lib/enterprise/recovery-usage-diagnostics";
import { AIUsageDashboard } from "@/components/admin/ai-usage/AIUsageDashboard";

export default async function AiUsagePage() {
  await requireAdmin();
  return <AIUsageDashboard {...await getRecoveryUsageDiagnostics()} />;
}
