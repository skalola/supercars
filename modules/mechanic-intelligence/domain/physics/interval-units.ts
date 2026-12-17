// Unit definitions in SI. Decimal scale and offset constants remain rational
// until the final directed rounding. This avoids cancellation near Celsius zero.
import { units } from "../engineering-units";
import { binaryFraction } from "./interval";
type Rational = [bigint, bigint];
const one = BigInt(1),
  two = BigInt(2),
  ten = BigInt(10),
  zero = BigInt(0);
function decimal(s: string): Rational {
  const [mantissa, exponent = "0"] = s.toLowerCase().split("e");
  const decimals = mantissa.split(".")[1]?.length ?? 0;
  const scale = Number(exponent) - decimals,
    n = BigInt(mantissa.replace(".", ""));
  return scale < 0
    ? [n, ten ** BigInt(-scale)]
    : [n * ten ** BigInt(scale), one];
}
const mul = (a: Rational, b: Rational): Rational => [a[0] * b[0], a[1] * b[1]];
const add = (a: Rational, b: Rational): Rational => [
  a[0] * b[1] + b[0] * a[1],
  a[1] * b[1],
];
const ratio = (a: string, b = "1"): Rational =>
  mul(decimal(a), [decimal(b)[1], decimal(b)[0]]);
const scales: Record<string, Rational> = Object.fromEntries(
  Object.entries({
    mV: "0.001",
    mA: "0.001",
    kΩ: "1000",
    kW: "1000",
    kJ: "1000",
    kPa: "1000",
    MPa: "1000000",
    bar: "100000",
    mm: "0.001",
    µm: "0.000001",
    cm: "0.01",
    in: "0.0254",
    ft: "0.3048",
    yd: "0.9144",
    kN: "1000",
    lbf: "4.4482216152605",
    "mm²": "0.000001",
    "cm²": "0.0001",
    mph: "0.44704",
    lb: "0.45359237",
    L: "0.001",
    mL: "0.000001",
    "mL/s": "0.000001",
    min: "60",
  }).map(([k, v]) => [k, decimal(v)]),
);
scales["°F"] = scales["Δ°F"] = ratio("5", "9");
scales["km/h"] = ratio("1", "3.6");
scales["L/min"] = ratio("0.001", "60");
scales.psi = ratio("4.4482216152605", "0.00064516");
scales["lbf·ft"] = mul(scales.lbf, scales.ft);
const offset: Record<string, Rational> = {
  "°C": decimal("273.15"),
  "°F": mul(decimal("459.67"), scales["°F"]),
};
function rounded([signed, d]: Rational, upper: boolean) {
  if (!signed) return 0;
  const negative = signed < zero,
    n = negative ? -signed : signed,
    ceil = negative ? !upper : upper;
  let e = n.toString(2).length - d.toString(2).length;
  if (e >= 0 ? n < d << BigInt(e) : n << BigInt(-e) < d) e--;
  if (e > 1023)
    return (negative ? -1 : 1) * (ceil ? Infinity : Number.MAX_VALUE);
  const step = Math.max(-1074, e - 52);
  const top = step < 0 ? n * two ** BigInt(-step) : n,
    bottom = step > 0 ? d * two ** BigInt(step) : d;
  const significand =
    top / bottom + (ceil && top % bottom !== zero ? one : zero);
  return (negative ? -1 : 1) * Number(significand) * 2 ** step;
}
export function convertEndpoint(
  value: number,
  from: string,
  to: string,
  upper: boolean,
  reportedDecimal = false,
) {
  if (!units[from] || units[from] !== units[to])
    throw Error("Incompatible endpoint units");
  if (!Number.isFinite(value)) return value;
  if (from === to && !reportedDecimal) return value;
  const x = reportedDecimal ? decimal(String(value)) : binaryFraction(value);
  // Bound pi on both sides before rational outward rounding (degrees/radians).
  if (from !== to && units[from] === "angle") {
    const useUpper = (value >= 0) === upper;
    const pi = decimal((from === "deg" ? useUpper : !useUpper) ? "3.141592653589793239" : "3.141592653589793238");
    const factor:Rational = from === "deg" ? [pi[0],pi[1]*BigInt(180)] : [pi[1]*BigInt(180),pi[0]];
    return rounded(mul(x,factor),upper);
  }
  const mid = add(
    mul(x, scales[from] ?? [one, one]),
    offset[from] ?? [zero, one],
  );
  const k = offset[to] ?? [zero, one],
    s = scales[to] ?? [one, one];
  return rounded(mul(add(mid, [-k[0], k[1]]), [s[1], s[0]]), upper);
}
