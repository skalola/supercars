import assert from "node:assert/strict";
import test from "node:test";
import { electricalDependency } from "../modules/mechanic-intelligence/domain/physics/component-binding";
import { physicalActionSafety } from "../modules/mechanic-intelligence/domain/physical-action-safety";

test("separate component measurements cannot fulfill a requested electrical dependency", () => {
  for (const kind of ["lamp","pump","fan"]) for (const [a,b] of [["left","right"],["front","rear"]]) {
    const target = "Can I calculate power for the " + a + " " + kind + "?";
    const observations = [`The ${a} ${kind} measured 12 V.`,`The ${b} ${kind} draws 4 A.`];
    for (const order of [observations, [...observations].reverse()]) {
      assert.deepEqual(electricalDependency([...order,target], target,"power")?.missing, ["current"]);
      assert.equal(electricalDependency([...order,`The ${a} ${kind} draws 3 A.`,target],target,"power"),undefined);
    }
  }
});

test("exposure to an unsupported load invalidates earlier support confirmation", () => {
  for (const support of ["stand","jack","support"]) for (const change of ["buckled","gave way","moved"]) {
    const reports = ["The truck is secured on a locked lift.",`The ${support} under the truck suddenly ${change}.`];
    assert.equal(physicalActionSafety([...reports,"Can I extend my arm beneath the truck?"])?.urgency,"IMMEDIATE");
  }
  assert.equal(physicalActionSafety(["The truck is secured on a locked lift. Can I extend my arm beneath the truck?"]),undefined);
});

test("requested operating state scopes solver inputs and preserves rejected evidence", async () => {
  const {describeProblem} = await import("../modules/mechanic-intelligence/domain/physics/problem");
  const {planPhysicalGoal} = await import("../modules/mechanic-intelligence/domain/physics/goal-planner");
  for (const entity of ["resistor A","resistor B"]) {
    const voltage = `The hot ${entity} measured 12 V.`;
    const resistance = `The cold ${entity} measured 3 ohms.`;
    for (const observations of [[voltage,resistance],[resistance,voltage]]) {
      const ask = "What is its hot current?";
      const plan = planPhysicalGoal(describeProblem([...observations,ask]),"G");
      assert.equal(plan.selected,undefined);
      const dependency = plan.requirements.find(r => r.relationship === "ohmic-branch")!;
      assert.deepEqual(dependency.missing,["resistance"]);
      const rejected = dependency.bindings.find(b => b.rejection === "DIFFERENT_OPERATING_CONDITION")!;
      assert.equal(rejected.component,entity.toLowerCase());
      assert.equal(rejected.event,observations.indexOf(resistance));
      assert.equal(rejected.condition,"cold");
      const matched = [...observations,`The hot ${entity} measured 6 ohms.`,ask];
      assert.equal(planPhysicalGoal(describeProblem(matched),"G").selected?.result.low,2);
    }
  }
});

test("loss of a supporting surface invalidates the underbody action prerequisite", () => {
  for (const surface of ["ground","floor","pavement"]) for (const support of ["stand","jack","ramp"]) {
    const events = ["The truck is secured on a locked lift.",`The ${surface} beneath the ${support} just crumbled.`,"Can I reach under the truck?"];
    assert.equal(physicalActionSafety(events)?.urgency,"IMMEDIATE");
    events[1] = `The ${surface} beneath the ${support} has not crumbled.`;
    assert.equal(physicalActionSafety(events),undefined);
  }
});

test("definition requests preserve the unit and defer computations and safety to their owners", async () => {
  const {informationalObjective} = await import("../modules/mechanic-intelligence/domain/informational-objective");
  for (const [unit, expected] of [["RPM","rotational speed"],["kPa","pressure"],["mA","current"]]) {
    assert.ok(informationalObjective(`The chart has two values. What does ${unit} mean?`)?.detail.includes(expected));
  }
  assert.equal(informationalObjective("Calculate power from 12 V and 2 A."),undefined);
  const {getConsumerGuidance} = await import("../modules/mechanic-intelligence/domain/consumer-guidance");
  assert.equal(getConsumerGuidance("My brake hose has burst. What does RPM mean?").urgency,"IMMEDIATE");
});

test("indicator evidence requires component-specific verification", async () => {
  const {informationalObjective} = await import("../modules/mechanic-intelligence/domain/informational-objective");
  for (const [entity,check] of [["thermostat","opening"],["water pump","circulation"],["cooling fan","requested fan state"]]) {
    assert.ok(informationalObjective(`Would a coolant warning prove the ${entity} is defective?`)?.detail.includes(check));
  }
  assert.equal(informationalObjective("How do I replace the water pump?"),undefined);
  assert.equal(informationalObjective("Does a warning prove the water pump or thermostat failed?"),undefined);
});

test("peak and minimum objectives require matching statistical evidence", async () => {
  const {extremumDependency} = await import("../modules/mechanic-intelligence/domain/measurement-evidence");
  for (const quantity of ["current","pressure","temperature","voltage"]) {
    for (const statistic of ["maximum","minimum"]) {
      const ask = `Can I infer the ${statistic} ${quantity}?`;
      assert.equal(extremumDependency(`I recorded the average ${quantity}. ${ask}`)?.quantity,quantity);
      assert.equal(extremumDependency(`I recorded the average and the peak ${quantity}. ${ask}`),undefined);
    }
  }
});

test("observed extrema are selected by statistic and dimension before arithmetic", async () => {
  const {recordedStatistic} = await import("../modules/mechanic-intelligence/domain/measurement-evidence");
  for (const [unit,quantity] of [["A","current"],["kPa","pressure"],["V","voltage"]]) {
    const question = `What peak ${quantity} was recorded?`;
    assert.ok(recordedStatistic(`The meter logged a mean of 3 ${unit} and maximum of 18 ${unit}. ${question}`)?.detail.includes("18 "+unit));
    assert.equal(recordedStatistic(`The rated maximum is 18 ${unit}. ${question}`),undefined);
    assert.equal(recordedStatistic(`The meter recorded a maximum of 9 mm. ${question}`),undefined);
  }
});

test("the magnitude of a temperature difference is invariant to operand order", async () => {
  const {resolveEngineeringRequest} = await import("../modules/mechanic-intelligence/domain/physics/engineering-request");
  for (const values of [[12,30],[30,12]]) {
    for (const scale of ["Celsius","Fahrenheit"]) {
      const question = `Inlet air is ${values[0]} degrees ${scale} and outlet air is ${values[1]} degrees ${scale}. What is the magnitude of the temperature change?`;
      const answer = resolveEngineeringRequest([question], "SHOP");
      assert.match(answer?.title ?? "", /18 Δ/);
    }
  }
});
