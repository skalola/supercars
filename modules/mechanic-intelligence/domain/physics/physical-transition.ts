import { z } from "zod";
import { convertPhysicalUnit } from "../engineering-tools";
import { units } from "../engineering-units";
import { bounds, compareBounds, intervalOperation } from "./interval";
import { convertEndpoint } from "./interval-units";

const reading = z.object({
  reference: z.string().min(1),
  value: z.number().finite(),
  unit: z.string().refine(unit => Object.hasOwn(units, unit)),
  component: z.string().min(1),
  quantity: z.string().min(1),
});
const transition = z.object({
  initial: reading.extend({ role: z.literal("observed_initial") }),
  change: reading.extend({ role: z.literal("proposed_change"), value: z.number().finite().nonnegative() }),
  limit: reading.extend({ role: z.literal("applicable_limit"), direction: z.enum(["minimum", "maximum"]) }),
  operation: z.enum(["add", "subtract"]),
});

export function evaluatePhysicalTransition(input: z.input<typeof transition>) {
  const parsed = transition.safeParse(input);
  if (!parsed.success) return { status: "MISSING_EVIDENCE" as const, issues: parsed.error.issues.map(issue => issue.path.join(".")) };
  const { initial, change, limit, operation } = parsed.data;
  const mismatches = [change, limit].flatMap(reading => [
    ...(reading.component === initial.component ? [] : [reading.role + ".component"]),
    ...(reading.quantity === initial.quantity ? [] : [reading.role + ".quantity"]),
    ...(units[reading.unit] === units[initial.unit] ? [] : [reading.role + ".dimension"]),
  ]);
  if (units[initial.unit] === "temperature") mismatches.push("change.requires_temperature_interval");
  if (mismatches.length) return { status: "MISSING_EVIDENCE" as const, issues: mismatches };
  const unit = limit.unit;
  const enclosure = (reading: typeof initial | typeof change) => bounds(
    convertEndpoint(reading.value, reading.unit, unit, false, true),
    convertEndpoint(reading.value, reading.unit, unit, true, true),
  );
  const limitInterval = limit.direction === "minimum" ? bounds(limit.value, Infinity) : bounds(-Infinity, limit.value);
  const predicted = intervalOperation(operation, enclosure(initial), enclosure(change));
  const startingValue = convertPhysicalUnit(initial.value, initial.unit, unit);
  const changeValue = convertPhysicalUnit(change.value, change.unit, unit);
  const value = operation === "add" ? startingValue + changeValue : startingValue - changeValue;
  if (!predicted || !Number.isFinite(value)) return { status: "MISSING_EVIDENCE" as const, issues: ["predicted_result.finite_value"] };
  return {
    status: "EVALUATED" as const,
    value, unit,
    decision: compareBounds(predicted, limitInterval),
    receipt: {
      relationship: operation,
      engine: "interval",
      outputRole: "predicted_result",
      component: initial.component,
      quantity: initial.quantity,
      inputs: { initial: initial.reference, change: change.reference, limit: limit.reference },
      predicted,
      applicableLimit: { direction: limit.direction, value: limit.value, unit },
    },
  };
}
