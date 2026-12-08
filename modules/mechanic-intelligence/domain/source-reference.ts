import type { MechanicEvidence } from "./contracts";

export type SourceReference = {
  sourceType: MechanicEvidence["sourceType"];
  title: string;
  revision: string;
  href: string;
  applicability: string;
  use: "PUBLIC_LINK_REFERENCE";
};
