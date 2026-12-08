import { z } from "zod";
import { compositeOperandsSupported, reportedCommonReference, reportedLoad } from "./engineering-composite-tools";
import { calculateEngineering } from "./engineering-tools";

import { engineeringObservations, isRatedObservation } from "./engineering-perception";
import type { Reading } from "./engineering-units";
export const factKinds = [
  "vehicle",
  "configuration",
  "system",
  "symptom",
  "condition",
  "code",
  "location",
  "reference",
  "specification",
  "range",
  "repair",
  "observation",
  "contradiction",
  "correction",
  "intent",
] as const;
export const cognitivePlanSchema = z.strictObject({
  facts: z
    .array(
      z.strictObject({
        kind: z.enum(factKinds),
        turn: z.number().int().nonnegative(),
        quote: z.string().trim().min(1).max(500),
      }),
    )
    .max(16),
  steps: z
    .array(
      z.strictObject({
        op: z.string().max(32),
        args: z.array(z.string().regex(/^(q|r)\d{1,2}$/)).max(4),
        unit: z.string().max(12).nullable().optional(),
      }),
    )
    .max(5),
  method: z.enum([
    "none",
    "loaded_supply",
    "shared_dependency",
    "delivery",
    "relative_motion",
    "command_feedback",
    "identify_layout",
    "compare_axes",
    "release_travel",
    "isolate_force",
  ]),
  evidence: z.array(z.number().int().nonnegative()).max(3),
});
export type CognitiveFact = z.infer<typeof cognitivePlanSchema>["facts"][number];
import { cognitiveRevision, type KnowledgePassage } from "./cognitive-contract";
export const cognitiveSkills = {
  shared_dependency: {
    condition: "Two affected loads have a plausible shared path in the fitted architecture.",
    hypothesis: "A change at a common supply, return or control point could affect both loads together.",
    check:
      "Verify the shared path on the applicable circuit diagram, then compare it with the individual branches during the symptom.",
  },
  loaded_supply: {
    condition: "A load is energized and supply and return potentials share a reference.",
    hypothesis: "Resistance in either wiring path can reduce the voltage available to the load.",
    check: "Compare the supply and return losses under the same load before isolating a connection.",
    source: "https://www.delphiautoparts.com/en-us/resource-center/article/how-to-perform-a-voltage-drop-test",
  },
  delivery: {
    condition: "A delivery measurement and the applicable target are available at the same operating point.",
    hypothesis:
      "A pressure discrepancy can arise from control, electrical supply, hydraulic delivery or the measurement setup.",
    check:
      "Compare delivered pump power and return-path loss during the symptom using the fitted control system’s procedure. With correct electrical delivery, compare pressure and flow to isolate a restriction or another hydraulic cause.",
    source: "https://www.delphiautoparts.com/en-us/resource-center/article/how-to-perform-a-voltage-drop-test",
  },
  relative_motion: {
    condition: "Adjacent parts were observed under the same reversal or load.",
    hypothesis: "Lost motion can be localized at the interface where one side moves before the other.",
    check:
      "Compare relative movement at each adjoining interface, and verify the attachment before selecting a repair.",
  },
  command_feedback: {
    condition: "A command and an independent response were observed under matching conditions.",
    hypothesis:
      "A request describes intended operation. A mismatch can arise in actuation, supply, mechanics or the feedback channel.",
    check:
      "Verify the physical response and its measurement under the same command before attributing the mismatch to a component.",
  },
  identify_layout: {
    condition: "More than one installed design could explain the observations.",
    hypothesis: "Different control layouts can produce similar symptoms and require different checks.",
    check:
      "Resolve the VIN/build information and installed equipment against the applicable wiring or service diagram before selecting a test or part.",
  },
  compare_axes: {
    condition: "Measurements refer to a machined surface with defined axes and heights.",
    hypothesis:
      "Change along one axis at different heights and change between axes at one height describe different geometry.",
    check: "For out-of-round, compare perpendicular diameters at the same height.",
  },
  release_travel: {
    condition: "Gear engagement changes with the engine running and clutch release is in question.",
    hypothesis:
      "Incomplete clutch release can keep the input shaft turning even with apparently normal pedal travel.",
    check:
      "Have the actual release mechanism travel or pressure-plate lift measured against the fitted system’s specification before choosing a clutch kit.",
    source:
      "https://aftermarket.zf.com/en/aftermarket-portal/for-workshops/useful-tips/clutches/clutch-does-not-disengage/",
  },
  isolate_force: {
    condition: "The comparison uses simultaneous or procedurally comparable force readings.",
    hypothesis:
      "Unequal measured force establishes an imbalance. Several mechanical, friction or actuation conditions could account for it.",
    check: "Localize the cause with the applicable inspection and test procedure before selecting parts.",
  },
} as const;
type Calculation = {
  op: string;
  args: string[];
  value: number;
  unit: string;
  formula: string;
  voltageLoss?: { supply: number; ground: number };
  assumption: string;
  text: string;
};
export function executeCognitivePlan(
  turns: readonly string[],
  raw: unknown,
  passages: readonly KnowledgePassage[],
) {
  const parsed = cognitivePlanSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { facts, steps, method, evidence } = parsed.data;
  if (facts.some((f) => !turns[f.turn]?.includes(f.quote)) || evidence.some((i) => !passages[i])) return null;
  const observations = engineeringObservations(turns),
    values = new Map<string, Reading>(observations.map((q) => [q.id, q])),
    calculations: Calculation[] = [];
  const conflict = facts.some((f) => f.kind === "contradiction");
  if (conflict && steps.length) return null;
  for (const [i, step] of steps.entries()) {
    if (!compositeOperandsSupported(step.op, step.args.length)) return null;
    const inputs = step.args.map((id) => values.get(id));
    if (inputs.some((v) => !v) || new Set(step.args).size !== step.args.length) return null;
    if (step.op === "power" && observations.some(q => step.args.includes(q.id) && isRatedObservation(turns, q))) return null;
    const args = inputs as Reading[],
      reference = facts.filter((f) => f.kind === "reference"),
      conditions = facts.filter((f) => f.kind === "condition");
    let operation = step.op;
    if (operation === "range") {
      const limits = step.args.slice(1).map((id) => observations.find((o) => o.id === id));
      if (
        args.length !== 3 ||
        !facts.some(f => f.kind === "range" && limits.every(q => q && f.turn === q.turn && f.quote.includes(q.quote)))
      )
        return null;
      const outputUnit = step.unit || args[0].unit;
      const [reading, low, high] = [
        calculateEngineering("convert", [args[0]], outputUnit),
        calculateEngineering("convert", [args[1]], outputUnit),
        calculateEngineering("convert", [args[2]], outputUnit),
      ];
      if (!reading.ok || !low.ok || !high.ok || low.value > high.value) return null;
      const { value, unit } = reading;
      const where = value < low.value ? "below" : value > high.value ? "above" : "within";
      calculations.push({
        ...step,
        value,
        unit,
        formula: "lower ≤ measured ≤ upper",
        assumption: "The supplied limits must apply under the same test conditions.",
        text: `The measurement of ${value} ${unit} is ${where} the supplied range of ${low.value}–${high.value} ${unit}.`,
      });
      values.set("r" + i, reading);
      continue;
    }
    const compare = ["compare", "max_limit", "min_limit"].includes(operation);
    if (compare) {
      const spec = observations.find((o) => o.id === step.args[1]);
      if (
        !spec ||
        !facts.some((f) => f.kind === "specification" && f.turn === spec.turn && f.quote.includes(spec.quote)
          && (operation !== "min_limit" || /\b(?:minimum|min\.? limit|lower limit)\b/i.test(f.quote))
          && (operation !== "max_limit" || /\b(?:maximum|max|upper limit)\b/i.test(f.quote)))
      )
        return null;
      operation = "difference";
    }
    if (operation === "loaded_path") {
      const sampleTurn = observations.find(q => q.id === step.args[0])?.turn;
      if (
        args.length !== 3 ||
        (step.unit && step.unit !== "V") ||
        !reference.some((f) => f.turn === sampleTurn && reportedCommonReference(f.quote)) ||
        !conditions.some((f) => f.turn === sampleTurn && reportedLoad(f.quote)) ||
        step.args.some(id => !observations.some(q => q.id === id && q.turn === sampleTurn))
      )
        return null;
      const v = args.map((a) => calculateEngineering("convert", [a], "V"));
      if (!v[0].ok || !v[1].ok || !v[2].ok) return null;
      const [s, h, l] = [v[0].value, v[1].value, v[2].value];
      if (l < 0 || h < l || s < h) return null;
      const diff = (a: number, b: number) => Number((a - b).toPrecision(9));
      const value = diff(h, l),
        feed = diff(s, h),
        ground = l;
      calculations.push({
        ...step,
        value,
        unit: "V",
        formula: "Vload = Vfeed − Vreturn",
        voltageLoss: { supply: feed, ground },
        assumption: cognitiveSkills.loaded_supply.condition,
        text: `Voltage across the load is ${value} V. Supply-side loss is ${feed} V and return-side loss is ${ground} V. ${feed === ground ? "The losses are equal." : (feed > ground ? "Supply" : "Return") + " wiring accounts for the larger loss."}`,
      });
      values.set("r" + i, { value, unit: "V" });
      continue;
    }
    const r = calculateEngineering(operation, args, step.unit || undefined);
    if (!r.ok) return null;
    let text = `${r.formula} gives ${r.unit === "1" ? r.value + ":1" : r.value + " " + r.unit}.`;
    if (compare)
      text =
        r.value === 0
          ? "The measurement equals the supplied reference."
          : `The measurement is ${Math.abs(r.value)} ${r.unit} ${r.value > 0 ? "above" : "below"} the supplied ${step.op === "max_limit" ? "maximum" : step.op === "min_limit" ? "minimum" : "reference"}.`;
    if (step.op === "max_limit" || step.op === "min_limit") {
      const maximum = step.op === "max_limit";
      const within = maximum ? r.value <= 0 : r.value >= 0;
      text += ` It ${within ? "meets" : "does not meet"} the supplied ${maximum ? "maximum" : "minimum"}.`;
    }
    calculations.push({ ...step, ...r, text });
    values.set("r" + i, r);
  }
  const selected = evidence.map((i) => passages[i]);
  const skill = method === "none" ? null : cognitiveSkills[method];
  if (!facts.length || (!calculations.length && !skill && !selected.length && !conflict)) return null;
  return {
    revision: cognitiveRevision,
    observations,
    facts,
    calculations,
    method,
    selected,
    conflict,
    finding: calculations.map((c) => c.text).join(" "),
    conditional: skill?.hypothesis,
    check: skill?.check,
    assumption: skill?.condition,
    methodSource: skill && "source" in skill ? skill.source : null,
  };
}
