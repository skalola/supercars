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
  // Travel depends on effective face area; equal bore alone cannot establish it.
  // With an air pocket, bypass, or extra outlet the displaced volume can
  // take another path, so the ideal two-piston inference cannot be applied.
  const unequalGeometry = /\b(?:rod side|annular|different|unequal|stepped|tandem|accumulator|additional outlet)\b/i.test(stem);
  const nonIdeal = /\b(?:air pocket|trapped air|leak(?:s|ing|age)?|flex(?:ible|ing)|expand(?:s|ing)?)\b/i.test(
    stem.replace(/\b(?:without|no|free of) (?:any )?(?:air pockets?|trapped air|leaks?|leakage)\b/gi, ""));
  const equalFaces = /\b(?:equal[- ](?:effective |piston |face )?areas?|equal[- ]area pistons?|(?:same|identical|matching) (?:effective |piston |face )?areas?|areas? (?:are|is) (?:equal|identical|the same))\b/i;
  const matches = [
    ["clutch-torque-transfer", /\b(?:friction|spring.loaded) clutch\b/i, /clamp/i],
    ["air-shock-extension", /air.assisted shock/i, /pressure/i],
    ...(!unequalGeometry && !nonIdeal ? [["hydraulic-piston-travel", equalFaces, /hydraulic|fluid[- ](?:filled|coupled)|incompressible fluid/i] as const] : []),
    ["series-voltage-balance", /\bseries\b/i, /voltage drop/i],
    ["evaporator-cooling", /\bevaporator\b/i, /\b(?:heat|airflow|airstream|air)\b/i],
  ] as const;
  const hits = matches.filter(([, component, effect]) => component.test(stem) && effect.test(stem));
  if (hits.length === 1 && !/\b(?:except|not|instead|unlike|versus|failed)\b/i.test(stem)) return "principle:" + hits[0][0];
}
