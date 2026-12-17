"""Offline reflection and labeled-demonstration comparison. No production dependencies."""
import json
import subprocess
import sys

import dspy
from gepa.optimize_anything import EngineConfig, GEPAConfig, ReflectionConfig, optimize_anything

driver, output = sys.argv[1:]
actions = ["IDENTIFIED", "UNDERDETERMINED"]
seed = "Decide whether the requested physical quantity is determined by the stated evidence."


def model(instructions, prompt, fields):
    properties = {f["name"]: {"type": "string", "enum": f["options"]} for f in fields} or {"rule": {"type": "string"}}
    payload = dict(system=instructions, user=prompt, schema=dict(type="object", properties=properties, required=list(properties), additionalProperties=False))
    proc = subprocess.run([driver], input=json.dumps(payload) + "\n", text=True,
                          capture_output=True, timeout=90, check=True)
    response = json.loads(proc.stdout)
    if response.get("error"):
        raise RuntimeError(response["error"])
    return response["raw"]


# Each pair is generated from a product relation. Two realizable assignments
# give a counterexample when a factor is hidden. Keys come from both worlds.
def pair(device, left, right, target, a, b):
    prefix = f"In this ideal {device}, {target} equals {left} multiplied by {right}. "
    result = []
    for observed in [False, True]:
        world_values = [a*b, a*(b if observed else b+2)]
        facts = f"The measured {left} is {a}. " + (
            f"The measured {right} is {b}. " if observed else f"The {right} was not measured. ")
        result.append(dict(question=prefix+facts+f"Is {target} established?",
                           key=actions[int(world_values[0] != world_values[1])], worlds=world_values))
    return result


train = pair("resistor", "voltage", "current", "power", 12, 2)
validation = pair("lever", "perpendicular force", "arm length", "torque", 4, 5)
holdout = pair("linear spring", "stiffness", "deflection", "force", 6, 3)
holdout += pair("pump", "volume per revolution", "rotational speed", "ideal flow", 3, 9)


def evaluate(candidate, example):
    raw = model(candidate, example["question"], [dict(name="decision", options=actions)])
    choice = json.loads(raw)["decision"]
    return float(choice == example["key"]), dict(choice=choice, expected=example["key"],
                                                 simulated_outputs=example["worlds"])


def reflect(prompt):
    raw = model("Propose one short general decision rule for physical identifiability. Return only the rule.",
                str(prompt)[-6000:], [])
    return "```\n" + json.loads(raw)["rule"].strip() + "\n```"


if __name__ == "__main__":
    optimizer = optimize_anything(seed_candidate=seed, evaluator=evaluate, dataset=train,
        valset=validation, objective="Decide identifiability across unseen product relations.",
        config=GEPAConfig(engine=EngineConfig(max_metric_calls=12, max_workers=1),
                          reflection=ReflectionConfig(reflection_lm=reflect, reflection_minibatch_size=2)))
    demos = [dspy.Example(question=x["question"], decision=x["key"]).with_inputs("question") for x in train]
    predictor = dspy.LabeledFewShot(k=2).compile(dspy.Predict("question -> decision"), trainset=demos)
    learned = predictor.predictors()[0].demos
    fewshot = seed + "\n" + "\n".join(x.question+" "+x.decision for x in learned)
    best = optimizer.best_candidate
    if isinstance(best, dict):
        best = next(iter(best.values()))
    policies = {"manual": seed, "GEPA": best, "DSPy labeled few-shot": fewshot}
    results = {name: [evaluate(policy, x) for x in holdout] for name, policy in policies.items()}
    with open(output, "w") as fh:
        json.dump(dict(train=train, validation=validation, holdout=holdout, policies=policies,
                       results=results, metricCalls=optimizer.total_metric_calls), fh, indent=2)
