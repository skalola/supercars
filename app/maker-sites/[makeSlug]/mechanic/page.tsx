import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MechanicPageContent } from "@/components/mechanic-assistant/MechanicPageContent";
import { getMakerSiteConfig } from "@/lib/maker-sites/config";
import { resolveMechanicDeliveryProfile } from "@/lib/mechanic-assistant/profile-registry";
import { getMechanicVehicleSeed, type MechanicSearchParams } from "@/lib/mechanic-assistant/vehicle-seed";
import { buildMechanicCoverageMatrix, MECHANIC_COVERAGE_SYSTEMS } from "@/modules/mechanic-intelligence/domain/coverage";

type Props = { params: Promise<{ makeSlug: string }>; searchParams: Promise<MechanicSearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const maker = getMakerSiteConfig((await params).makeSlug);
  if (!maker?.enabled) return {};
  return {
    title: `${maker.displayName} Mechanic Assistant`,
    description: `Explore symptom guidance and browse parts for ${maker.displayName} vehicles.`,
    alternates: { canonical: `https://${maker.hostname}/mechanic` },
  };
}

export default async function ManufacturerMechanicPage({ params, searchParams }: Props) {
  const maker = getMakerSiteConfig((await params).makeSlug);
  if (!maker?.enabled) notFound();
  const profile = resolveMechanicDeliveryProfile({ surface: "MANUFACTURER", hostname: maker.hostname });
  if (profile?.audience !== "MANUFACTURER") notFound();

  const vehicle = await getMechanicVehicleSeed(await searchParams, profile.makeSlug);
  const [coverage] = buildMechanicCoverageMatrix([maker]);
  const unvalidatedSystems = coverage.systems.flatMap(({ system, diagnosticCoverage }) => {
    const label = MECHANIC_COVERAGE_SYSTEMS.find(({ id }) => id === system)?.label;
    return label && diagnosticCoverage === "NOT_VALIDATED" ? [label] : [];
  });
  return <MechanicPageContent vehicle={vehicle} manufacturer={{
    make: { name: maker.displayName, slug: profile.makeSlug },
    accent: maker.accent, unvalidatedSystems,
  }} />;
}
