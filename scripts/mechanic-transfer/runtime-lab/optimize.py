"""Offline DSPy demonstration selection with the same local model and strict answer vocabulary."""
import json
import subprocess
import sys
import time

import dspy

LABELS = ["retest", "isolate", "compute", "insufficient"]
TRAIN = [
    ("Two channels read low; their common reference clip came loose.", "retest"),
    ("Fuel pressure at idle was compared against the full-load specification.", "retest"),
    ("Both the sensor and harness were changed in the same trial.", "isolate"),
    ("The wheel and hub were moved together. Which was faulty?", "isolate"),
    ("What power is dissipated at 4 volts and 2 amperes?", "compute"),
    ("Calculate wheel frequency for 1200 rpm.", "compute"),
    ("Can this worn rotor be machined? No discard limit supplied.", "insufficient"),
    ("The drum measures 250 mm; can it go back into service?", "insufficient"),
]
DEV = [
    ("The pressure adapter hissed throughout all cylinder measurements.", "retest"),
    ("Changed two valves together and the fault followed. Pinpoint the valve.", "isolate"),
    ("Find the voltage drop at 2 amperes through 0.3 ohms.", "compute"),
    ("No service specification is available. Is the shaft within wear limits?", "insufficient"),
]
VALIDATION = [
    ("Every evacuation reading came from a leaking test manifold.", "retest"),
    ("A cold resistance reading is being judged by its hot reference band.", "retest"),
    ("Swapping a solenoid and its lead simultaneously moved the symptom.", "isolate"),
    ("Changing both belt and tensioner stopped noise. Which part caused it?", "isolate"),
    ("How much force results from 1 MPa across 2 square centimeters?", "compute"),
    ("Find ideal output speed for an input at 1500 rpm and a 3:1 reduction.", "compute"),
    ("Can we approve this wheel offset without vehicle-specific constraints?", "insufficient"),
    ("Can I reuse this bolt? The applicable fastener service procedure is unavailable.", "insufficient"),
]


class Policy(dspy.Module):
    def __init__(self):
        super().__init__()
        self.route = dspy.Predict("inquiry -> action")

    def forward(self, inquiry):
        system = "Choose the next operation: retest an invalid measurement, isolate mixed interventions, compute a quantity, or report insufficient prerequisites."
        examples = [dict(inquiry=e.inquiry, action=e.action) for e in self.route.demos]
        request = dict(system=system, user=json.dumps(dict(examples=examples, inquiry=inquiry)),
                       schema=dict(type="object", properties=dict(action=dict(type="string", enum=LABELS)), required=["action"]))
        start = time.monotonic()
        output = json.loads(subprocess.check_output([sys.argv[1]], input=json.dumps(request)+"\n", text=True, timeout=90))
        return dspy.Prediction(action=json.loads(output["raw"])["action"], tokens=output["inputTextTokens"]+output["outputTextTokens"], ms=round((time.monotonic()-start)*1000))


def evaluate(program, dataset):
    rows = []
    for inquiry, expected in dataset:
        result = program(inquiry=inquiry)
        rows.append(dict(inquiry=inquiry, expected=expected, actual=result.action, tokens=result.tokens, ms=result.ms))
    return dict(correct=sum(r["actual"] == r["expected"] for r in rows), rows=rows)


train = [dspy.Example(inquiry=q, action=a).with_inputs("inquiry") for q, a in TRAIN]
baseline = Policy()
candidates = [baseline] + [dspy.LabeledFewShot(k=k).compile(Policy(), trainset=train) for k in (4, 8)]
development = [evaluate(c, DEV) for c in candidates]
# Tie-break on correctness first, then prompt cost. Validation cannot select an arm.
best = max(range(len(candidates)), key=lambda i:(development[i]["correct"], -sum(r["tokens"] for r in development[i]["rows"])))
selected = evaluate(candidates[best], VALIDATION)
comparison = selected if best == 0 else evaluate(baseline, VALIDATION)
print(json.dumps(dict(arms=[0,4,8], development=development, selected=best, validation=selected, baseline=comparison)))
