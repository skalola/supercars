import test from "node:test";
import assert from "node:assert/strict";
import {verifiedInterpretation} from "../modules/mechanic-intelligence/domain/verified-interpretation";

test("complete requested comparisons preserve denominator, units, verdict and unavailable percent", () => {
  for (const role of ["OWNER", "SHOP"] as const) {
    const review = (text: string) => verifiedInterpretation([text], [], role);
    const nominal = review("The regulator delivered 0.55 MPa. Its reference is 500 kPa. How far above nominal is that, in both kPa and percent of nominal?");
    assert.deepEqual(nominal?.calculations.map(r=>[r.op,r.value,r.unit]),[["compare",50,"kPa"],["deviation",10,"%"]]);
    const zero = review("The indicator measured 2 mm. Its target is 0 mm. How far above target is that in both mm and percent?");
    assert.match(zero?.finding ?? "",/2 mm above.*percentage deviation is undefined/i);
    const bound = review("The test motor at the specified temperature drew 1.4 A. The exercise specifies a maximum of 1.25 A. Is this acceptable and by what margin?");
    assert.match(bound?.finding ?? "",/0.15 A above.*does not meet the supplied maximum/i);
    const imbalance = review("The lifts measured 75 N and 60 N. The index is the absolute difference divided by the greater measurement. What percentage is that?");
    assert.deepEqual(imbalance?.calculations.map(r=>[r.op,r.value,r.unit]),[["imbalance",20,"%"]]);
    for (const inquiry of [
      "The inlet measured 12 kPa. The outlet minimum is 14 kPa. Does it pass?",
      "The outlet may have been at 16 kPa. The specified maximum is 12 kPa. Is this acceptable?",
      "The fixture measured 180 mm. Its target is 200 mm. What percentage of target did it achieve?",
      "The lifts measured 4 N and 7 N. What percentage is that?",
      "The lifts measured 4 N and 7 N. Divide the absolute difference by the average reading. What percentage is that?",
      "The fixture measured 220 V. The reference is 11 A. How far below nominal in both volts and percent?",
    ]) assert.equal(review(inquiry),null,inquiry);
  }
});
