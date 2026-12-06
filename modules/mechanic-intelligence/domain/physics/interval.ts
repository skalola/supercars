// Endpoints are binary64 enclosures. Open ends describe strict inequalities.
// Rounding is directed by comparing the exact binary rational with the rounded
// operation. This keeps exact integer limits inclusive without hiding roundoff.
export type Bounds = {
  low: number;
  high: number;
  openLow: boolean;
  openHigh: boolean;
};
export function bounds(
  low: number,
  high = low,
  openLow = false,
  openHigh = false,
): Bounds {
  if (
    Number.isNaN(low) ||
    Number.isNaN(high) ||
    low > high ||
    (low === high && (openLow || openHigh || !Number.isFinite(low)))
  )
    throw Error("Empty or invalid interval");
  return {
    low,
    high,
    openLow: openLow || low === -Infinity,
    openHigh: openHigh || high === Infinity,
  };
}
export function contains(a: Bounds, value: number) {
  return (
    (value > a.low || (!a.openLow && value === a.low)) &&
    (value < a.high || (!a.openHigh && value === a.high))
  );
}
const buffer = new DataView(new ArrayBuffer(8));
export function adjacent(x: number, up: boolean) {
  if (x === (up ? Infinity : -Infinity)) return x;
  if (x === 0) return up ? Number.MIN_VALUE : -Number.MIN_VALUE;
  buffer.setFloat64(0, x);
  buffer.setBigUint64(
    0,
    buffer.getBigUint64(0) + (x > 0 === up ? BigInt(1) : -BigInt(1)),
  );
  return buffer.getFloat64(0);
}
export function binaryFraction(x: number): [bigint, bigint] {
  buffer.setFloat64(0, Math.abs(x));
  const bits = buffer.getBigUint64(0),
    exponent = Number(bits >> BigInt(52));
  const mantissa =
    ((bits & ((BigInt(1) << BigInt(52)) - BigInt(1))) +
      (exponent ? BigInt(1) << BigInt(52) : BigInt(0))) *
    (x < 0 ? -BigInt(1) : BigInt(1));
  const shift = Math.max(1, exponent) - 1075;
  return shift >= 0
    ? [mantissa << BigInt(shift), BigInt(1)]
    : [mantissa, BigInt(1) << BigInt(-shift)];
}
type Op = "add" | "subtract" | "multiply" | "divide";
function directed(x: number, y: number, op: Op, up: boolean) {
  const z =
    op === "add"
      ? x + y
      : op === "subtract"
        ? x - y
        : op === "multiply"
          ? x * y
          : x / y;
  if (Number.isNaN(z) && op === "multiply" && (x === 0 || y === 0)) return 0;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return z;
  if (!Number.isFinite(z)) return adjacent(z, up);
  const [a, b] = binaryFraction(x),
    [c, d] = binaryFraction(y),
    [m, n] = binaryFraction(z);
  const numerator =
    op === "multiply"
      ? a * c
      : op === "divide"
        ? a * d
        : a * d + (op === "add" ? b * c : -b * c);
  const denominator =
    op === "multiply" ? b * d : op === "divide" ? b * c : b * d;
  const diff =
    (numerator * n - m * denominator) *
    (denominator < BigInt(0) ? -BigInt(1) : BigInt(1));
  return (up ? diff > BigInt(0) : diff < BigInt(0)) ? adjacent(z, up) : z;
}
export function intervalOperation(
  op: Op,
  a: Bounds,
  b: Bounds,
  sameOperand = false,
): Bounds | undefined {
  if (op === "divide" && contains(b, 0)) return;
  if (sameOperand) {
    if (op === "subtract") return bounds(0);
    if (op === "divide") return bounds(1);
  }
  if (op === "add" || op === "subtract") {
    const plus = op === "add";
    return bounds(
      directed(a.low, plus ? b.low : b.high, op, false),
      directed(a.high, plus ? b.high : b.low, op, true),
      a.openLow || (plus ? b.openLow : b.openHigh),
      a.openHigh || (plus ? b.openHigh : b.openLow),
    );
  }
  if (op === "divide") {
    const reciprocal = bounds(
      b.high === 0 ? -Infinity : directed(1, b.high, "divide", false),
      b.low === 0 ? Infinity : directed(1, b.low, "divide", true),
      b.openHigh,
      b.openLow,
    );
    return intervalOperation("multiply", a, reciprocal);
  }
  const endpoints = (v: Bounds) => [
    { x: v.low, open: v.openLow },
    { x: v.high, open: v.openHigh },
  ];
  const products = endpoints(a).flatMap((x, i) =>
    endpoints(b).flatMap((y, j) =>
      sameOperand && i !== j
        ? []
        : [
            {
              low: directed(x.x, y.x, op, false),
              high: directed(x.x, y.x, op, true),
              open: x.open || y.open,
            },
          ],
    ),
  );
  if (contains(a, 0) || contains(b, 0))
    products.push({ low: 0, high: 0, open: false });
  const low = Math.min(...products.map((p) => p.low)),
    high = Math.max(...products.map((p) => p.high));
  return bounds(
    low,
    high,
    products.filter((p) => p.low === low).every((p) => p.open),
    products.filter((p) => p.high === high).every((p) => p.open),
  );
}
export function compareBounds(value: Bounds, limit: Bounds) {
  const below =
    value.high < limit.low ||
    (value.high === limit.low && (value.openHigh || limit.openLow));
  const above =
    value.low > limit.high ||
    (value.low === limit.high && (value.openLow || limit.openHigh));
  if (below || above) return "OUTSIDE";
  const fitsLow =
    value.low > limit.low ||
    (value.low === limit.low && (value.openLow || !limit.openLow));
  const fitsHigh =
    value.high < limit.high ||
    (value.high === limit.high && (value.openHigh || !limit.openHigh));
  return fitsLow && fitsHigh ? "WITHIN" : "OVERLAPS";
}
