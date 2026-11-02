import Link from "next/link";
import { notFound } from "next/navigation";
import { reportServerError } from "@/lib/observability/error-reporting";
import { PartTypeCategorySelector } from "@/components/parts/PartTypeCategorySelector";
import { PartsWorkspaceShell } from "@/components/parts/PartsWorkspaceShell";
import { VehiclePartOfferBrowser } from "@/components/parts/VehiclePartOfferBrowser";
import { VehiclePartHeroSession } from "@/components/parts/VehiclePartHeroSession";
import { getVehiclePartTypeDetail } from "@/lib/parts/part-detail-service";
import { getPartsEngineeringRecommendation } from "@/lib/parts/engineering-recommendation-service";
import { getApplicablePartSystems, getApplicablePartTypes, getPartTaxonomySearchIndex } from "@/lib/parts/vehicle-parts-service";

type PageProps = {
  params: Promise<{ make: string; model: string; partType: string }>;
};

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export default async function VehiclePartTypePage({ params }: PageProps) {
  const values = await params;
  const detail = await getVehiclePartTypeDetail({
    makeSlug: values.make,
    modelSlug: values.model,
    partTypeSlug: values.partType,
    offerPage: 1,
  });
  if (!detail) notFound();

  const [systems, initialPartTypes, searchIndex, engineeringRecommendation] = await Promise.all([
    getApplicablePartSystems({ makeSlug: detail.vehicle.make.slug, modelSlug: detail.vehicle.model.slug }),
    getApplicablePartTypes({
      makeSlug: detail.vehicle.make.slug,
      modelSlug: detail.vehicle.model.slug,
      systemSlug: detail.partType.system.slug,
    }),
    getPartTaxonomySearchIndex(),
    getPartsEngineeringRecommendation({
      makeSlug: detail.vehicle.make.slug,
      modelSlug: detail.vehicle.model.slug,
      excludeComponentTypeId: detail.partType.id,
    }).catch((error) => {
      reportServerError(error, {
        route: "vehicle-part-type-page",
        makeSlug: detail.vehicle.make.slug,
        modelSlug: detail.vehicle.model.slug,
        operation: "engineering-recommendation",
      });
      return null;
    }),
  ]);

  const backParams = new URLSearchParams({ make: detail.vehicle.make.slug, model: detail.vehicle.model.slug });
  const changeVehicleParams = new URLSearchParams(backParams);
  changeVehicleParams.set("selectVehicle", "1");
  const vehicleDetailPath = `/make/${detail.vehicle.make.slug}/${detail.vehicle.model.slug}`;
  const initialVehicle = {
    year: detail.vehicle.year,
    makeName: detail.vehicle.make.name,
    makeSlug: detail.vehicle.make.slug,
    makeLogoUrl: detail.vehicle.make.logoUrl,
    modelName: detail.vehicle.model.name,
    modelSlug: detail.vehicle.model.slug,
    variant: detail.vehicle.variant,
    imageUrl: detail.vehicle.imageUrl,
    engine: detail.vehicle.engine,
    horsepower: detail.performance.currentBuild.horsepowerMax,
    torque: detail.performance.currentBuild.torqueMax,
    weight: detail.performance.stock.weight,
    drivetrain: detail.vehicle.drivetrain,
    transmission: detail.vehicle.transmission,
    aspiration: getAspiration(detail.vehicle.engine),
    buildStage: detail.compatibility.label,
    detailPath: vehicleDetailPath,
    exactOwnedVehicle: false,
  };
  const initialAccent = {
    title: detail.partType.name,
    horsepowerGain: formatGainRange(detail.performance.selectedPartImpact.horsepowerGainMin, detail.performance.selectedPartImpact.horsepowerGainMax, "HP"),
    torqueGain: formatGainRange(detail.performance.selectedPartImpact.torqueGainMin, detail.performance.selectedPartImpact.torqueGainMax, "LB-FT"),
    evidence: detail.performance.selectedPartImpact.suppressedToPreventDoubleCount
      ? "Already represented in this build"
      : detail.performance.selectedPartImpact.confidence
        ? `${detail.performance.selectedPartImpact.confidence} evidence`
        : "Gain not documented",
    documented: detail.performance.selectedPartImpact.numericalEvidenceAvailable
      && !detail.performance.selectedPartImpact.suppressedToPreventDoubleCount,
  };
  const initialRecommendation = engineeringRecommendation ?? (detail.buildGuidance.nextUpgrade ? {
    title: detail.buildGuidance.nextUpgrade.name,
    summary: detail.buildGuidance.nextUpgrade.reason,
    href: detail.buildGuidance.nextUpgrade.href,
  } : {
    title: "Build your passport",
    summary: "Add installed modifications so the next balanced upgrade can be identified.",
  });

  return (
    <PartsWorkspaceShell
      className="part-type-workspace-shell"
      contentClassName="part-type-detail-shell"
      contentLabel={`${detail.vehicle.make.name} ${detail.vehicle.model.name} parts`}
    >
      <nav className="part-type-detail-breadcrumbs" aria-label="Parts breadcrumb">
        <Link href={`/parts?${backParams}`}>Parts</Link>
        <span>/</span>
        <span>{detail.partType.system.name}</span>
        <span>/</span>
        <strong>{detail.partType.name}</strong>
      </nav>

      <VehiclePartHeroSession
        makeSlug={detail.vehicle.make.slug}
        modelSlug={detail.vehicle.model.slug}
        partTypeSlug={detail.partType.slug}
        systemSlug={detail.partType.system.slug}
        year={detail.vehicle.year}
        initialVehicle={initialVehicle}
        initialAccent={initialAccent}
        initialRecommendation={initialRecommendation}
        changeVehicleHref={`/parts?${changeVehicleParams}`}
      />

      <PartTypeCategorySelector
        systems={systems}
        searchIndex={searchIndex}
        initialPartTypes={initialPartTypes}
        initialSystemSlug={detail.partType.system.slug}
        initialPartTypeSlug={detail.partType.slug}
        makeSlug={detail.vehicle.make.slug}
        modelSlug={detail.vehicle.model.slug}
        year={detail.vehicle.year}
        vehicleId={null}
      />

      <section className="part-type-available-section">
        <VehiclePartOfferBrowser
          makeSlug={detail.vehicle.make.slug}
          modelSlug={detail.vehicle.model.slug}
          partTypeSlug={detail.partType.slug}
          systemSlug={detail.partType.system.slug}
          year={detail.vehicle.year}
          initialProducts={detail.availableAt}
          initialPagination={detail.offerSummary.pagination}
          initialProductCount={detail.offerSummary.productCount}
        />
        <p className="part-type-affiliate-disclosure">SUPERCAR DASH may earn a commission from qualifying purchases through partner links.</p>
      </section>
    </PartsWorkspaceShell>
  );
}

function formatGainRange(min: number | null, max: number | null, suffix: string) { if (min == null || max == null) return "Not documented"; return min === max ? `+${min} ${suffix}` : `+${min}–${max} ${suffix}`; }
function getAspiration(engine?: string | null) { if (!engine) return null; return /turbo|supercharg/i.test(engine) ? "Forced Induction" : "Naturally Aspirated"; }
