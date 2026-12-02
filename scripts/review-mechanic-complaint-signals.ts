import { readNhtsaComplaintSignals } from "@/modules/mechanic-intelligence/infrastructure/complaint-signals";

const [make, model, year] = process.argv.slice(2);
if (!make || !model || !year) throw new Error("Pass MAKE MODEL YEAR to review one vehicle scope.");

void readNhtsaComplaintSignals({ make, model, year: Number(year) }).then((result) => {
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "REVIEW_ONLY") process.exitCode = 1;
});
