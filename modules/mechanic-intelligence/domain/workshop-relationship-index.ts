import { readInquiryMessage } from "./inquiry-context";
import { workshopComparisonPair } from "./workshop-comparison-pair";

export function workshopComparisonSubject(inquiry: string) {
  return workshopComparisonPair(inquiry)?.subject;
}

// Name the physical design as well as the effect. A generic component term cannot
// make a design-specific operating relationship applicable to the vehicle.
export function workshopTheorySubject(inquiry: string) {
  const { stem, choices } = readInquiryMessage(inquiry);
  if (choices) return;
  const matches = [
    ["clutch-torque-transfer", /\b(?:friction|spring.loaded) clutch\b/i, /clamp/i],
    ["air-shock-extension", /air.assisted shock/i, /pressure/i],
    ["hydraulic-piston-travel", /equal (?:piston )?areas?|equal.area pistons?/i, /hydraulic/i],
    ["series-voltage-balance", /\bseries\b/i, /voltage drop/i],
    ["evaporator-cooling", /\bevaporator\b/i, /\b(?:heat|airflow|airstream|air)\b/i],
  ] as const;
  const hits = matches.filter(([, component, effect]) => component.test(stem) && effect.test(stem));
  if (hits.length === 1 && !/\b(?:except|not|instead|unlike|versus|failed)\b/i.test(stem)) return "principle:" + hits[0][0];
}
