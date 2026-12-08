"""Local GEPA and DSPy semantic optimization. No customer or sealed inquiries."""
import json
import runpy
import subprocess
import sys
from pathlib import Path
import dspy
from gepa.optimize_anything import EngineConfig, GEPAConfig, ReflectionConfig, optimize_anything

folder = Path(__file__).resolve().parent
lab = runpy.run_path(str(folder / "optimize-identifiability.py"))
model = lab["model"]
actions = ["INDISTINGUISHABLE", "ONE_COMPATIBLE", "OUTSIDE_MODEL"]
seed = "Classify which single-factor explanations are consistent with the bench observations."


def bench(factors, states):
    trials = [dict(changed=[f for f,flag in zip(factors,bits) if flag], symptomCleared=clear)
              for bits,clear in states]
    observations = ["Only " + (" and ".join(t["changed"]) or "the original settings") +
                    " in use: symptom " + ("cleared." if t["symptomCleared"] else "remained.") for t in trials]
    question = ("Assume either change alone could account for recovery, and all test conditions match. "
                "The available changes are " + " and ".join(factors) + ". " + " ".join(observations) +
                " How many of those single-cause explanations fit all observations?")
    return dict(factors=factors,trials=trials,question=question)


def designs(factors, validation=False):
    combined = ((1,1),True)
    first = ((1,0),True)
    second = ((0,1),True)
    unchanged = ((0,0),False)
    return [bench(factors, states) for states in (
        [unchanged,combined], [unchanged,second,combined] if validation else [first,combined],
        [second,first] if validation else [((0,0),True),combined])]


train = designs(["replacement coil","replacement plug"]) + designs(["new filter","new pump"],True)
dev = designs(["revised belt tension","alternate pulley"],True)
holdout = designs(["replacement damper","replacement mount"],True) + designs(["alternate amplifier","alternate speaker"])
all_cases = train + dev + holdout
labels = json.loads(subprocess.run(["node","--import","tsx",str(folder/"label-interventions.ts")],
    input=json.dumps(all_cases),capture_output=True,text=True,check=True).stdout)
for case,label in zip(all_cases,labels):
    case["proof"] = label


def evaluate(candidate, example):
    prediction = json.loads(model(candidate,example["question"],[dict(name="decision",options=actions)]))["decision"]
    proof = example["proof"]
    return float(prediction==proof["status"]),dict(prediction=prediction,expected=proof["status"],
                                                    compatible=proof["compatible"],predictions=proof["predictions"])


def reflect(prompt):
    rule = json.loads(model("Propose a general method to compare predicted and observed interventions.",
                            str(prompt)[-6000:],[]))["rule"]
    return "```\n"+rule+"\n```"


optimizer = optimize_anything(seed_candidate=seed,evaluator=evaluate,dataset=train,valset=dev,
    objective="Identify consistency under interventions across mechanisms.",
    config=GEPAConfig(engine=EngineConfig(max_metric_calls=22,max_workers=1),
                      reflection=ReflectionConfig(reflection_lm=reflect,reflection_minibatch_size=2)))
best = optimizer.best_candidate
if isinstance(best,dict):
    best = next(iter(best.values()))
examples = [dspy.Example(question=c["question"],decision=c["proof"]["status"]).with_inputs("question") for c in train]
compiled = dspy.LabeledFewShot(k=3).compile(dspy.Predict("question -> decision"),trainset=examples)
fewshot = seed + "\n" + "\n".join(x.question+" "+x.decision for x in compiled.predictors()[0].demos)
policies = {"manual":seed,"GEPA":best,"DSPy":fewshot}
development = {k:[evaluate(v,x) for x in dev] for k,v in policies.items()}
selected = max(policies,key=lambda k:sum(v[0] for v in development[k]))
results = {k:[evaluate(v,x) for x in holdout] for k,v in policies.items()}
Path(sys.argv[2]).write_text(json.dumps(dict(training=train,development=dev,validation=holdout,
    developmentResults=development,policies=policies,selectedBeforeValidation=selected,
    validationResults=results,metricCalls=optimizer.total_metric_calls),indent=2))
