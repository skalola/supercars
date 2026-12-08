import type { PhysicsProblem } from "./problem";

// A stated reduction defines input turns per output turn. Use only the
// opposite shaft's speed and return the magnitude for an ideal fixed mesh.
export function fixedReductionSpeed(p: PhysicsProblem) {
  if (!p.explicitRequest || p.unresolved.length || p.intervalRequest || p.active.length !== 2) return;
  const ratio = p.active.find(q => q.unit === "1" && q.quote.includes(":"));
  const speed = p.active.find(q => q.unit === "rpm");
  const target = p.ask.match(/\b(input|output)(?: shaft)? (?:speed|rpm)\b/i)?.[1].toLowerCase();
  if (!ratio || !speed || !target || speed.value < 0) return;
  const receivesInput = /\breduction receives\s*$/i.test(p.turns[speed.turn].slice(0, speed.start));
  const measuredShaft = speed.sample.shaft ?? (receivesInput ? "input" : undefined);
  if (measuredShaft !== (target === "input" ? "output" : "input")) return;
  if (/\b(?:clutch|coupling|belt) (?:slips|is slipping|was slipping)\b/i.test(speed.sentence) &&
      !/\b(?:not|never|if|might|unrelated|another|no longer|previously|formerly|unless|possibly)\b/i.test(speed.sentence)) {
    return {title:"The fixed ratio alone cannot establish actual shaft speed",
      detail:"The reported slip breaks the fixed speed relationship between its driving and driven sides. Use a contemporaneous speed reading on the requested shaft, or establish that the drive is transmitting without slip before applying the nominal reduction.",
      status:"MISSING_EVIDENCE" as const, request:{target:target+" shaft speed",classification:"INAPPLICABLE"},calculations:[]};
  }
  if (/\b(?:slip\w*|converter|variable|uncertain|unknown|not|might|possibly|reverse|torque|tolerance)\b/i.test(p.turns.join(" "))) return;
  const value = target === "input" ? speed.value * ratio.value : speed.value / ratio.value;
  if (!Number.isFinite(value)) return;
  const equation = target === "input" ? "input speed = output speed × reduction" : "output speed = input speed ÷ reduction";
  const args = [speed.id, ratio.id];
  return {title: target + " shaft speed: " + Number(value.toPrecision(10)) + " rpm",
    detail: "For the stated fixed reduction of " + ratio.quote + ", " + equation +
      ". The supplied " + measuredShaft + " speed is " + speed.quote + ". This is the ideal speed magnitude.",
    status:"VALIDATED" as const, request:{target:target+" shaft speed",classification:"CONDITIONALLY_SOLVABLE",inputs:args},
    calculations:[{op:"fixed_reduction_speed",args,equation,value,unit:"rpm"}]};
}
