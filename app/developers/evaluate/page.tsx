import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { EvaluationWorkbench } from "@/components/developers/EvaluationWorkbench";

export default function IntelligenceEvaluationPage() {
  return (
    <main className="developer-main">
      <DeveloperPageHeading eyebrow="Commercial evaluation" title="Compare deterministic intelligence, not marketing claims." description="Run service, mechanic, or parts evaluation through one resolved vehicle context. Compare result codes with an existing-system baseline and download the evidence summary." />
      <EvaluationWorkbench />
    </main>
  );
}
