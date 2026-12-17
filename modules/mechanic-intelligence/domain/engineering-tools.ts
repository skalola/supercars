import { canonicalUnit, units, type Reading } from "./engineering-units";
import { create, unitDependencies } from "mathjs";

// Math.js receives only these internal unit tokens. Model text never reaches a math parser.
const { unit: physicalUnit } = create(unitDependencies, {});
const mathUnit: Record<string, string> = {
  Ω: "ohm",
  "kΩ":"kohm", "µm":"um",
  "°C": "degC",
  "°F": "degF",
  "N·m": "N m",
  "lbf·ft": "lbf ft",
  "m²": "m^2",
  "cm²": "cm^2",
  "mm²": "mm^2",
  "m³": "m^3",
  "m³/s": "m^3/s",
  "J/(kg·K)": "J/(kg K)",
  lb: "lbm",
  mph: "mi/h",
  ΔK: "K",
  "Δ°C": "degC",
  "Δ°F": "degF",
};
export const engineeringBasis: Record<string, string> = {
  voltage: "V",
  current: "A",
  resistance: "ohm",
  power: "W",
  pressure: "Pa",
  length: "m",
  rotation: "rpm",
  force: "N",
  torque: "N·m",
  angle: "rad",
  area: "m²",
  speed: "m/s",
  temperature: "K",
  mass: "kg",
  massflow: "kg/s",
  flow: "m³/s",
  volume: "m³",
  time: "s",
  energy: "J",
  heatcapacity: "J/(kg·K)",
  interval: "ΔK",
  percent: "%",
  ratio: "1",
};
export function convertPhysicalUnit(value: number, from: string, to: string) {
  if (!units[from] || units[from] !== units[to]) throw Error("Incompatible physical dimensions");
  return convertKnown(value,from,to);
}
function convertKnown(value: number, from: string, to: string) {
  if (from === to) return value;
  const source = mathUnit[from] ?? from, destination = mathUnit[to] ?? to;
  if (units[from] === "interval" && units[to] === "interval") {
    // Temperature differences use the scale factor without the absolute zero offset.
    const scale = physicalUnit(1, source).toNumber(destination) - physicalUnit(0, source).toNumber(destination);
    return value * scale;
  }
  return physicalUnit(value, source).toNumber(destination);
}
type Formula = {
  purpose: string;
  inputs: readonly string[];
  output: string;
  equation: string;
  assumption: string;
  compute: (...v: number[]) => number;
  positive?: readonly number[];
  nonnegative?: readonly number[];
};
const formulas: Record<string, Formula> = {
  difference: {
    purpose: "Signed difference between comparable readings",
    inputs: ["*", "="],
    output: "same",
    equation: "a − b",
    assumption: "Compatible quantities and reference basis.",
    compute: (a, b) => a - b,
  },
  deviation: {
    purpose: "Percent deviation from a supplied nonzero reference",
    inputs: ["*", "="],
    output: "%",
    equation: "100 × (measured − reference) / |reference|",
    assumption: "Reference is a supplied nonzero target.",
    compute: (a, b) => (100 * (a - b)) / Math.abs(b),
  },
  imbalance: {
    purpose: "Relative imbalance between two nonnegative readings",
    inputs: ["*", "="],
    output: "%",
    equation: "100 × |a − b| / max(a,b)",
    assumption: "Procedure specifies the higher reading as denominator.",
    nonnegative: [0, 1],
    compute: (a, b) => (100 * Math.abs(a - b)) / Math.max(a, b),
  },
  voltage: {
    purpose: "Voltage across one ohmic branch",
    inputs: ["current", "resistance"],
    output: "V",
    equation: "V = I R",
    assumption: "One ohmic branch at a common operating point.",
    nonnegative: [1],
    compute: (i, r) => i * r,
  },
  current: {
    purpose: "Current through one ohmic branch",
    inputs: ["voltage", "resistance"],
    output: "A",
    equation: "I = V / R",
    assumption: "One ohmic branch.",
    positive: [1],
    compute: (v, r) => v / r,
  },
  resistance: {
    purpose: "Resistance inferred from branch voltage and current",
    inputs: ["voltage", "current"],
    output: "ohm",
    equation: "R = V / I",
    assumption: "Voltage and current refer to the same resistive branch.",
    compute: (v, i) => v / i,
  },
  power: {
    purpose: "DC electrical power at one operating point",
    inputs: ["voltage", "current"],
    output: "W",
    equation: "P = V I",
    assumption: "DC values at the same device and operating point.",
    compute: (v, i) => v * i,
  },
  series: {
    purpose: "Equivalent resistance of two series-connected resistors",
    inputs: ["resistance", "resistance"],
    output: "ohm",
    equation: "R = R1 + R2",
    assumption: "Resistors in series.",
    nonnegative: [0, 1],
    compute: (a, b) => a + b,
  },
  parallel: {
    purpose: "Equivalent resistance of two parallel-connected resistors",
    inputs: ["resistance", "resistance"],
    output: "ohm",
    equation: "R = R1 R2 / (R1 + R2)",
    assumption: "Two positive resistors in parallel.",
    positive: [0, 1],
    compute: (a, b) => (a * b) / (a + b),
  },
  torque: {
    purpose: "Torque from perpendicular force and lever arm",
    inputs: ["force", "length"],
    output: "N·m",
    equation: "T = F r",
    assumption: "Perpendicular force at the stated lever arm.",
    positive: [1],
    compute: (f, r) => f * r,
  },
  rotational_work: {
    purpose:"Mechanical work over angular displacement", inputs:["torque","angle"], output:"J",
    equation:"W = T θ", assumption:"Constant torque about the rotation axis; signed displacement in radians.",
    compute:(torque,angle)=>torque*angle,
  },
  hydraulic_force: {
    purpose: "Ideal piston force from differential pressure and effective area",
    inputs: ["pressure", "area"],
    output: "N",
    equation: "F = Δp A",
    assumption: "Differential pressure over effective piston area, neglecting friction.",
    positive: [1],
    compute: (p, a) => p * a,
  },
  hydraulic_pressure: {
    purpose: "Ideal differential pressure from piston force and effective area",
    inputs: ["force", "area"],
    output: "Pa",
    equation: "Δp = F / A",
    assumption: "Net piston force over effective area, neglecting friction.",
    positive: [1],
    compute: (f, a) => f / a,
  },
  ratio: {
    purpose: "Simultaneous input-to-output shaft speed ratio",
    inputs: ["rotation", "rotation"],
    output: "1",
    equation: "ratio = input speed / output speed",
    assumption: "Simultaneous shaft readings.",
    compute: (a, b) => a / b,
  },
  surface_speed: {
    purpose: "Tangential speed from diameter and rotational speed",
    inputs: ["rotation", "length"],
    output: "m/s",
    equation: "v = π D rpm / 60",
    assumption: "Diameter at the surface, no slip for road speed.",
    positive: [1],
    compute: (rpm, d) => (Math.PI * d * rpm) / 60,
  },
  flow: {
    purpose: "Mean volumetric flow over a measured collection interval",
    inputs: ["volume", "time"],
    output: "L/min",
    equation: "Q = volume / time",
    assumption: "Mean volumetric flow over the interval.",
    positive: [1],
    nonnegative: [0],
    compute: (v, t) => v / t,
  },
  heat: {
    purpose: "Sensible heat transfer from mass, heat capacity and temperature change",
    inputs: ["mass", "heatcapacity", "interval"],
    output: "J",
    equation: "Q = m c ΔT",
    assumption: "Constant specific heat, no phase change.",
    positive: [0, 1],
    compute: (m, c, t) => m * c * t,
  },
  convert: {
    purpose: "Express a reported quantity in a compatible unit",
    inputs: ["*"],
    output: "same",
    equation: "value in requested unit",
    assumption: "Same physical dimension.",
    compute: (v) => v,
  },
};
export const engineeringAudiences = ["OWNER", "SHOP"] as const;
export type EngineeringAudience = (typeof engineeringAudiences)[number];
export const ENGINEERING_DISCOVERY_LIMITS = { maxReadings: 12, maxChoices: 42 } as const;

const formulaContract = {
  version: 1,
  kind: "formula",
  audiences: engineeringAudiences,
  restrictions: "Allowlisted units, finite operands and dimension-compatible outputs only.",
  safety: "Arithmetic alone cannot confirm a failure, authorize a repair or supply a vehicle specification.",
  evidence: "Use current observations for the same physical relationship; verify the stated operating assumptions.",
  outputSchema: { ok: "true", value: "finite number", unit: "canonical unit", formula: "string", assumption: "string" },
  failureReasons: [
    "UNKNOWN_TOOL_OR_MISSING_INPUT", "INCOMPATIBLE_INPUT", "INVALID_DOMAIN",
    "INVALID_OUTPUT_UNIT", "UNDEFINED_RESULT",
  ],
} as const;

// Both agents discover formulas here; only eligible operation/operand IDs enter the model schema.
export const toolCatalog = Object.entries(formulas).map(([id, f]) => ({
  ...formulaContract,
  id,
  purpose: f.purpose,
  inputs: f.inputs,
  maxOperands: f.inputs.length,
  outputUnit: f.output,
  applicability: f.assumption,
  equation: f.equation,
  positiveOperands: f.positive ?? [],
  nonnegativeOperands: f.nonnegative ?? [],
}));
export function calculateEngineering(op: string, readings: readonly Reading[], targetUnit?: string) {
  const f = Object.hasOwn(formulas, op) ? formulas[op] : null;
  if (!f || readings.length !== f.inputs.length)
    return { ok: false, reason: "UNKNOWN_TOOL_OR_MISSING_INPUT" } as const;
  const typed = readings.map((r) => {
    const u = canonicalUnit(r.unit);
    return u && Number.isFinite(r.value) ? units[u] : null;
  });
  if (typed.some((u, i) => !u || !(f.inputs[i] === "*" || (f.inputs[i] === "=" ? typed[0] : f.inputs[i]) === u)))
    return { ok: false, reason: "INCOMPATIBLE_INPUT" } as const;
  const values = typed.map((u, i) => convertKnown(readings[i].value, canonicalUnit(readings[i].unit)!, engineeringBasis[u!]));
  if (
    f.positive?.some((i) => values[i] <= 0) ||
    f.nonnegative?.some((i) => values[i] < 0) ||
    (typed[0] === "temperature" && ["deviation", "imbalance"].includes(op))
  )
    return { ok: false, reason: "INVALID_DOMAIN" } as const;
  const natural =
    f.output === "same"
      ? op === "difference" && typed[0] === "temperature"
        ? "ΔK"
        : canonicalUnit(readings[0].unit)!
      : f.output;
  const unit = targetUnit ? canonicalUnit(targetUnit) : natural;
  if (!unit || units[unit] !== units[natural]) return { ok: false, reason: "INVALID_OUTPUT_UNIT" } as const;
  let computed = f.compute(...values);
  // Suppress only roundoff at the scale of the operands when subtracting affine conversions.
  if (op === "difference" && Math.abs(computed) <= Number.EPSILON * Math.max(...values.map(Math.abs)))
    computed = 0;
  const value = convertKnown(computed, engineeringBasis[units[unit]], unit);
  return Number.isFinite(value)
    ? ({
        ok: true,
        value: Number(value.toPrecision(9)),
        unit,
        formula: f.equation,
        assumption: f.assumption,
      } as const)
    : ({ ok: false, reason: "UNDEFINED_RESULT" } as const);
}

export function applicableEngineeringTools(readings: readonly Reading[], audience: EngineeringAudience = "OWNER") {
  if (readings.length > ENGINEERING_DISCOVERY_LIMITS.maxReadings) return [];
  const dims = readings.flatMap((r) => {
    const name = canonicalUnit(r.unit);
    return name && Number.isFinite(r.value) ? [units[name]] : [];
  });
  return toolCatalog.filter((tool) =>
    tool.audiences.includes(audience) && tool.inputs.every((d, i) =>
      d === "*"
        ? dims.length > 0
        : d === "="
          ? dims.some((v, n) => dims.indexOf(v) !== n)
          : dims.filter((x) => x === d).length >= tool.inputs.slice(0, i + 1).filter((x) => x === d).length,
    ),
  );
}
