import { PilotRoiCalculator } from "@/components/developers/PilotRoiCalculator";

export default function PilotEvaluationPage() {
  return (
    <main className="developer-main">
      <section className="developer-heading">
        <p className="developer-kicker">Pilot evaluation</p>
        <h1>Model the business case with your numbers.</h1>
        <p>Configure an independent manufacturer or supplier/retailer pilot. Every output is calculated locally from buyer inputs and remains an illustrative hypothesis until controlled pilot results validate it.</p>
      </section>
      <PilotRoiCalculator />
    </main>
  );
}
