import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { PilotRoiCalculator } from "@/components/developers/PilotRoiCalculator";

export default function PilotEvaluationPage() {
  return (
    <main className="developer-main">
      <DeveloperPageHeading eyebrow="Pilot evaluation" title="Model the business case with your numbers." description="Configure an independent manufacturer or supplier/retailer pilot. Every output is calculated locally from buyer inputs and remains an illustrative hypothesis until controlled pilot results validate it." />
      <PilotRoiCalculator />
    </main>
  );
}
