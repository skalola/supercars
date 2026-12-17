// Analytic bench oracle. Source parameters set the expected ratio before either
// sensor reading is synthesized. No production calculator generates the labels.
import assert from "node:assert/strict";
import { resolveSiteComparison } from "../../../modules/mechanic-intelligence/domain/site-comparison-objective";

const instruments = [
  { kind: "speed", upstream: "input", downstream: "output", unit: "rpm", base: 600 },
  { kind: "pressure", upstream: "inlet", downstream: "outlet", unit: "kPa", base: 100 },
];
const receipts = [];
for (const instrument of instruments) {
  const { kind, upstream, downstream, unit, base } = instrument;
  for (const gain of [0.25, 1, 1.5, 4]) {
    const reference = kind === "pressure" ? " absolute" : "";
    const from = upstream + " was " + base + " " + unit + reference;
    const to = downstream + " was " + base * gain + " " + unit + reference;
    for (const reversed of [false, true]) {
      const ratio = reversed ? upstream + "-to-" + downstream : downstream + "-to-" + upstream;
      const task = "Give the " + ratio + " " + kind + " ratio and the " + kind + " rise.";
      for (const order of [[from, to], [to, from]]) {
        const request = "At the same instant " + order.join(" and ") + ". " + task;
        const result = resolveSiteComparison([request]);
        assert.deepEqual(result?.calculations.map(x => [x.value, x.unit]),
          [[reversed ? 1 / gain : gain, "1"], [base * (gain - 1), unit]], request);
        assert.equal(resolveSiteComparison([request.replace("same instant", "separate tests")]), undefined);
        if (kind === "pressure")
          assert.equal(resolveSiteComparison([request.replaceAll("absolute", "gauge")]), undefined);
        receipts.push({ kind, gain, reversed, first: order[0], verified: true });
      }
    }
  }
}
console.log(JSON.stringify({ model: "ideal gain at one operating point", receipts }, null, 2));
