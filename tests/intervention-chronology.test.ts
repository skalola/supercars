import assert from "node:assert/strict";
import test from "node:test";
import { coupledChangeComparison } from "../modules/mechanic-intelligence/domain/comparison-evidence";

test("a matched final absence does not fill a missing intermediate observation", () => {
  const result = coupledChangeComparison([
    "A guarded blower mount vibrated at startup. The technician realigned the support and tightened the fastener in the same maintenance pass.",
    "No readings were captured between those changes. Under the original startup conditions the vibration disappeared. Which action accounts for that?",
  ]);
  assert.match(result!.detail, /absent in the comparable retest/);
  assert.match(result!.title, /cannot isolate/);
  assert.doesNotMatch(result!.detail, /persisted after the first/);
});

test("conflicting observations from the same repeat do not verify either change", () => {
  const result = coupledChangeComparison([
    "The latch buzzed before service. The shop reseated its cover. One report says the buzz continued, but a second report from the same repeat says it was gone.",
    "Then the shop adjusted the latch. Do those records establish either effect?",
  ]);
  assert.match(result!.title, /conflicting/);
  assert.match(result!.detail, /No symptom outcome was recorded after the last change/);
});

test("explicit unknown final outcome is distinct from a reported absence", () => {
  const result = coupledChangeComparison([
    "The fan growled on its guarded test stand. The shop aligned the mount and replaced the guide.",
    "The outcome was not recorded. What does that establish?",
  ]);
  assert.match(result!.title, /lacks a retest outcome/);
});

test("a joint performed calibration and mechanical adjustment leave individual cause unresolved", () => {
  const result = coupledChangeComparison([
    "The fixture drive oscillated at the same command. In the same session the shop adjusted its linkage and performed a controller calibration.",
    "The same command no longer produced the oscillation. Can the effect be assigned to one action?",
  ]);
  assert.match(result!.title, /cannot isolate/);
  assert.match(result!.detail, /absent in the comparable retest/);
});

test("a later change cannot explain the absence already observed on the first retest", () => {
  const result = coupledChangeComparison([
    "A guarded fixture rattled at idle before the technician reseated its panel. The first repeat was quiet before another change.",
    "Then the technician adjusted a stop later. Does that second intervention explain the earlier absence?",
  ]);
  assert.match(result!.title, /later intervention cannot explain/);
  assert.match(result!.detail, /does not establish the first intervention as the sole cause/);
});

test("unchanged test conditions do not establish symptom persistence", () => {
  const result = coupledChangeComparison([
    "A fan buzzed during the test. The technician aligned a guard. The conditions remained unchanged.",
    "Then the technician replaced the mount. In a comparable retest the noise disappeared. What does this establish?",
  ]);
  assert.doesNotMatch(result?.detail ?? "", /persisted/);
});

test("a denied action cannot become part of a joint intervention", () => {
  const result = coupledChangeComparison([
    "A fan buzzed during the test. During the same session the technician aligned a guard and did not replace the mount.",
    "At the same command the noise disappeared. What can be attributed to the two changes?",
  ]);
  assert.equal(result, undefined);
});

test("continuing mechanical events count as observations even without the word symptom", () => {
  const result = coupledChangeComparison([
    "The slider jammed under load. A technician adjusted its guide. It still jammed at the same load.",
    "The technician then replaced the roller. The symptom disappeared in a matched test. Which action fixed it?",
  ]);
  assert.match(result?.detail ?? "", /persisted after the first/);
});

test("coordinated performed work during one session need not use two recognized action verbs", () => {
  const result = coupledChangeComparison([
    "At a warm-start setting the bench drive squeaked. During one maintenance pass the technician dressed the locating tab and corrected the bracket gap. No runs were recorded between the operations.",
    "The same warm-start test was silent. Can the result be assigned to a single operation?",
  ]);
  assert.match(result!.title, /cannot isolate/);
  assert.match(result!.detail, /absent in the comparable retest/);
});

test("a forecast does not establish completion or an observed retest", () => {
  const result = coupledChangeComparison([
    "The bench door hesitated. The shop planned a position adjustment and drive service. Neither task is confirmed as completed.",
    "The note says the door should travel smoothly afterward. Can the plan be credited?",
  ]);
  assert.match(result!.detail, /does not establish that either intervention was performed/);
  assert.match(result!.detail, /prediction.*not an observed retest/);
});

test("an unobserved intermediate phase does not turn a repeated setup into a mismatch", () => {
  const result = coupledChangeComparison([
    "The bench hatch latch buzzed during final travel. In one visit the shop reseated its plug and adjusted the shim, without testing between operations.",
    "The buzz disappeared on the same final-travel check. Which change resolved it?",
  ]);
  assert.match(result!.detail, /absent in the comparable retest/);
  assert.match(result!.title, /cannot isolate/);
});

test("mixed outcomes across repetitions differ from conflicting records of one repeat", () => {
  const result = coupledChangeComparison([
    "The bench climate switch signal dropped out. The operator cleaned its pins and put a replacement switch in, with no measurements between steps.",
    "The new signal dropped out on some cycles and was steady on others. Does that establish resolution?",
  ]);
  assert.match(result!.title, /not consistently absent/);
  assert.match(result!.detail, /does not establish resolution.*do not isolate a failed part/);
  assert.doesNotMatch(result!.title, /conflict/);
});

test("a single unperformed measurement does not become a proposed joint intervention", () => {
  const result = coupledChangeComparison([
    "The bench gauge reads low. The operator never performed the second pressure measurement. Can that establish an internal fault?",
  ]);
  assert.equal(result, undefined);
});

test("an observed absence on a next run predates a subsequent action", () => {
  const result = coupledChangeComparison([
    "An intermittent blower echo was audible on the guarded fixture. The technician reseated the housing panel. On the next run at the same speed there was no sound.",
    "The technician replaced a clip later and it remained quiet. Could that later action explain the earlier absence?",
  ]);
  assert.match(result!.title, /later intervention cannot explain/);
});

test("completed work without a logged retest supplies no outcome", () => {
  const result = coupledChangeComparison([
    "The shop aligned the guide and replaced the sleeve. They did not log a retest.",
    "Has either change been shown to solve the symptom?",
  ]);
  assert.match(result!.title, /lacks a retest outcome/);
});

test("a count of clean trials does not cancel a later recurrence", () => {
  const result = coupledChangeComparison([
    "The bench carrier jammed. During one visit they reseated the cover and adjusted the guide while leaving the setup unchanged.",
    "Two cycles were normal but the third jammed again. Does this establish a fix?",
  ]);
  assert.match(result!.detail, /two clean results before the symptom recurred/);
  assert.match(result!.detail, /does not establish resolution/);
});

test("repair phase changes by design while measured operating controls still have to match", () => {
  const compare = (rpm: number) => coupledChangeComparison([
    "Before repair the pump rattled at 900 rpm. The shop reseated the cover and tightened the bracket.",
    "After repair the noise was gone in the same test at " + rpm + " rpm. Which action fixed it?",
  ]);
  assert.match(compare(900)?.detail ?? "", /absent in the comparable retest/);
  assert.match(compare(1700)?.title ?? "", /confounded/);
});
