"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { PartnerExperienceSlug } from "@/modules/enterprise/domain/partner-experiences";

const Audience = createContext<{
  partner?: PartnerExperienceSlug;
  selectPartner: (partner: PartnerExperienceSlug) => void;
} | null>(null);

export function PilotAudience({ initial, children }: { initial?: PartnerExperienceSlug; children: ReactNode }) {
  const [partner, selectPartner] = useState(initial);
  return <Audience.Provider value={{ partner, selectPartner }}>{children}</Audience.Provider>;
}

export function usePilotAudience() {
  const audience = useContext(Audience);
  if (!audience) throw new Error("Pilot audience provider required");
  return audience;
}
