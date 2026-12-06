"""Independent exact-rational validation on a frozen candidate checkout. Run from repository root."""
import hashlib
import json
import math
import random
import subprocess
import sys
from fractions import Fraction as Q
from pathlib import Path

candidate, frozen = sys.argv[1:3]
checkout = Path(frozen).resolve()
units_file = checkout / "modules/mechanic-intelligence/domain/physics/interval-units.ts"
git_object = subprocess.check_output(
    ["git", "-c", "core.fsmonitor=false", "rev-parse", candidate + ":modules/mechanic-intelligence/domain/physics/interval-units.ts"], text=True
).strip()
data = units_file.read_bytes()
assert hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest() == git_object

# Each independent mapping expresses destination units from original recorded decimal text.
transforms = {
    ("°F", "°C"): lambda x: (x - 32) * Q(5, 9),
    ("°C", "°F"): lambda x: x * Q(9, 5) + 32,
    ("Δ°F", "Δ°C"): lambda x: x * Q(5, 9),
    ("°C", "K"): lambda x: x + Q("273.15"),
    ("psi", "kPa"): lambda x: x * Q("4.4482216152605") / Q("0.0254") ** 2 / 1000,
    ("yd", "µm"): lambda x: x * 914400,
    ("mL/s", "L/min"): lambda x: x * Q(3, 50),
    ("mph", "km/h"): lambda x: x * Q("1.609344"),
}
seed = 418056
draw = random.Random(seed)
cases = []
for (source, destination), convert in transforms.items():
    values = ["0", "32", "50", "-40", "0.1", "31.999999999999996", "32.00000000000001"]
    values.extend(str(draw.randrange(-10000, 10001) / 10) for _ in range(200))
    cases.extend({"x": x, "source": source, "destination": destination} for x in values)
program = """
const fs=require("node:fs"),path=require("node:path");
const root=process.argv[1];
const {convertEndpoint}=require(path.join(root,"modules/mechanic-intelligence/domain/physics/interval-units.ts"));
const {resolveEngineeringRequest}=require(path.join(root,"modules/mechanic-intelligence/domain/physics/engineering-request.ts"));
const cases=JSON.parse(fs.readFileSync(0,"utf8"));
const results=cases.map(({x,source,destination})=>[false,true].map(upper=>convertEndpoint(Number(x),source,destination,upper,true)));
const request="A cold plate ranges from 32 to 50 °F over its cycle. What are both actual temperature endpoints in °C?";
const roles=["OWNER","SHOP"].map(a=>{const out=resolveEngineeringRequest([request],a);return {role:a,reply:out?.title,operations:out?.calculations};});
console.log(JSON.stringify({results,roles}));
"""
actual = json.loads(subprocess.check_output(
    ["node", "--import", "tsx", "-e", program, str(checkout)], input=json.dumps(cases), text=True
))
assert len(actual["results"]) == len(cases)
one_ulp = 0
for row, (low, high) in zip(cases, actual["results"]):
    # node converts the incoming JS number back to canonical decimal; source texts intentionally round-trip.
    exact = transforms[(row["source"], row["destination"])](Q(row["x"]))
    assert Q.from_float(low) <= exact <= Q.from_float(high), (row, exact, low, high)
    assert low == high or math.nextafter(low, math.inf) == high, (row, low, high)
    one_ulp += low != high
print(json.dumps({"candidate": candidate, "verifiedSourceBlob": git_object, "seed": seed, "pairs": len(transforms),
    "cases": len(cases), "outwardEnclosures": len(cases), "singleUlpEnclosures": one_ulp,
    "exactRepresentableEndpoints": len(cases) - one_ulp, "sharedResolverPriorDefect": actual["roles"],
    "inputSha256": hashlib.sha256(json.dumps(cases).encode()).hexdigest()}, indent=2))
