import { connector, lengthUnit, numeral, reading } from "./measurement-quantity";

type Component = "bearing" | "journal" | "guide" | "stem";
type DiameterAssembly = "bearing" | "guide";

const surfaces = {
  inside: "(?:id|bore|inside diameter|inner diameter|internal diameter)",
  outside: "(?:od|outside diameter|outer diameter|external diameter|diameter)",
} as const;
const members: Record<Component, string> = {
  bearing: "(?:main )?bearing", journal: "(?:crank(?:shaft)? )?journal",
  guide: "(?:valve )?guide", stem: "(?:valve )?stem",
};
const prefix = "(?:(?:the|a|an|my|our|its) )?(?:(?:mating|matching) )?";
const size = String.raw`(?<value>${numeral})\s*(?<unit>${lengthUnit})`;

function diameterPattern(component: Component) {
  const inside = component === "bearing" || component === "guide";
  const side = inside ? "inside" : "outside";
  const surface = surfaces[side];
  const setup = component === "bearing" ? "(?:(?<setup>torqued|assembled|installed) )?" : "";
  const cap = component === "bearing" ? "(?: with the cap (?<cap>installed|torqued))?" : "";
  // An unnamed bore needs an explicit inside surface. A journal or valve stem
  // can be measured directly. A trailing surface, if supplied, must agree.
  const label = inside ? `(?: (?<surface>${surface}))?` : `(?: ${surface})?`;
  return new RegExp(`^${prefix}${setup}${members[component]}${label}${connector}${size}(?: (?<side>${side})(?: diameter)?)?${cap}$`);
}
const patterns = {
  bearing: diameterPattern("bearing"), journal: diameterPattern("journal"),
  guide: diameterPattern("guide"), stem: diameterPattern("stem"),
};

export function readDiameterObservation(clause: string, assembly: DiameterAssembly) {
  const components = assembly === "bearing" ? ["bearing", "journal"] as const : ["guide", "stem"] as const;
  for (const component of components) {
    const match = patterns[component].exec(clause)?.groups;
    if (!match) continue;
    const inside = component === components[0];
    if (inside && !match.surface && !match.side) continue;
    return { component, surface: inside ? "inside" as const : "outside" as const,
      ...reading(match.value, match.unit), setup: match.setup ?? match.cap, statement: clause };
  }
}
