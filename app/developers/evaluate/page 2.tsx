import { EvaluationWorkbench } from "@/components/developers/EvaluationWorkbench";

export default function IntelligenceEvaluationPage() {
  return (
    <main className="developer-main">
      <section className="developer-heading">
        <p className="developer-kicker">Commercial evaluation</p>
        <h1>Compare deterministic intelligence, not marketing claims.</h1>
        <p>Run service, mechanic, or parts evaluation through one resolved vehicle context. Compare result codes with an existing-system baseline and download the evidence summary.</p>
      </section>
      <EvaluationWorkbench />
    </main>
  );
}
