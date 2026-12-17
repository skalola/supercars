"""DSPy GEPA arm for the on-device physical-identifiability experiment."""
import runpy
from pathlib import Path
import json
import dspy

lab = runpy.run_path(str(Path(__file__).with_name("optimize-identifiability.py")))
model, actions = lab["model"], lab["actions"]


class LocalAdapter(dspy.Adapter):
    def __call__(self, lm, lm_kwargs, signature, demos, inputs):
        raw = model(signature.instructions, inputs["question"], [dict(name="decision", options=actions)])
        return [json.loads(raw)]


def metric(gold, pred, trace=None, pred_name=None, pred_trace=None):
    return dspy.Prediction(score=float(pred.decision == gold.decision),
                           feedback=f"Counterfactual outputs: {gold.worlds}; expected {gold.decision}.")


def propose(candidate, reflective_dataset, components_to_update):
    return {name: json.loads(model("Write one general physical identifiability instruction.",
                                   json.dumps([candidate[name], reflective_dataset[name]], default=str)[-6000:], []))["rule"]
            for name in components_to_update}


def examples(split):
    return [dspy.Example(question=x["question"], decision=x["key"], worlds=x["worlds"]).with_inputs("question")
            for x in lab[split]]


dspy.configure(lm=dspy.LM("local/apple"), adapter=LocalAdapter())
program = dspy.Predict(dspy.Signature("question -> decision", instructions=lab["seed"]))
optimizer = dspy.GEPA(metric=metric, max_metric_calls=12, instruction_proposer=propose,
                      num_threads=1, use_merge=False, track_stats=True, skip_perfect_score=False)
selected = optimizer.compile(program, trainset=examples("train"), valset=examples("validation"))
results = []
for item in examples("holdout"):
    decision = selected(question=item.question).decision
    results.append(dict(question=item.question, decision=decision, expected=item.decision, passed=decision==item.decision))
Path(lab["output"]).write_text(json.dumps(dict(instruction=selected.signature.instructions, results=results), indent=2))
