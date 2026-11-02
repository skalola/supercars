"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PartsVehicleHero, type PartsVehicleHeroVehicle } from "./PartsVehicleHero";
import type { PartsRecommendationSummary } from "./PerformanceRecommendationCarousel";

type PerformanceAccent = {
  title: string;
  horsepowerGain: string;
  torqueGain: string;
  evidence: string;
  documented: boolean;
};

type PrivateDetail = {
  vehicle: {
    id: string | null; vin: string | null; year: number | null; variant: string | null; imageUrl: string | null;
    engine: string | null; drivetrain: string | null; transmission: string | null; exactOwnedVehicle: boolean;
    make: { name: string; slug: string; logoUrl: string | null };
    model: { name: string; slug: string };
  };
  partType: { name: string };
  compatibility: { label: string };
  performance: {
    currentBuild: { horsepowerMax: number | null; torqueMax: number | null };
    stock: { weight: number | null };
    selectedPartImpact: {
      horsepowerGainMin: number | null; horsepowerGainMax: number | null;
      torqueGainMin: number | null; torqueGainMax: number | null;
      suppressedToPreventDoubleCount: boolean; confidence: string | null; numericalEvidenceAvailable: boolean;
    };
  };
  buildGuidance: { nextUpgrade: { name: string; reason: string; href: string } | null };
};

export function VehiclePartHeroSession({
  makeSlug,
  modelSlug,
  partTypeSlug,
  systemSlug,
  year,
  initialVehicle,
  initialAccent,
  initialRecommendation,
  changeVehicleHref,
}: {
  makeSlug: string;
  modelSlug: string;
  partTypeSlug: string;
  systemSlug: string;
  year: number | null;
  initialVehicle: PartsVehicleHeroVehicle;
  initialAccent: PerformanceAccent;
  initialRecommendation: PartsRecommendationSummary;
  changeVehicleHref: string;
}) {
  const [vehicle, setVehicle] = useState(initialVehicle);
  const [accent, setAccent] = useState(initialAccent);
  const [recommendation, setRecommendation] = useState(initialRecommendation);

  useEffect(() => {
    const vehicleId = new URLSearchParams(window.location.search).get("vehicleId");
    if (!vehicleId) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ system: systemSlug, vehicleId });
    if (year) params.set("year", String(year));
    fetch(`/api/parts/vehicles/${encodeURIComponent(makeSlug)}/${encodeURIComponent(modelSlug)}/part-types/${encodeURIComponent(partTypeSlug)}/detail?${params}`, {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => response.ok ? response.json() as Promise<PrivateDetail> : null)
      .then((detail) => {
        if (!detail?.vehicle.exactOwnedVehicle || controller.signal.aborted) return;
        const impact = detail.performance.selectedPartImpact;
        setVehicle({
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
          detailPath: detail.vehicle.vin ? `/vehicle/${detail.vehicle.vin}` : initialVehicle.detailPath,
          exactOwnedVehicle: true,
        });
        setAccent({
          title: detail.partType.name,
          horsepowerGain: formatGainRange(impact.horsepowerGainMin, impact.horsepowerGainMax, "HP"),
          torqueGain: formatGainRange(impact.torqueGainMin, impact.torqueGainMax, "LB-FT"),
          evidence: impact.suppressedToPreventDoubleCount ? "Already represented in this build" : impact.confidence ? `${impact.confidence} evidence` : "Gain not documented",
          documented: impact.numericalEvidenceAvailable && !impact.suppressedToPreventDoubleCount,
        });
        if (detail.buildGuidance.nextUpgrade) {
          setRecommendation({ title: detail.buildGuidance.nextUpgrade.name, summary: detail.buildGuidance.nextUpgrade.reason, href: detail.buildGuidance.nextUpgrade.href });
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [initialVehicle.detailPath, makeSlug, modelSlug, partTypeSlug, systemSlug, year]);

  return <PartsVehicleHero
    vehicle={vehicle}
    performanceAccent={accent}
    recommendationSummary={recommendation}
    changeVehicleControl={<Link className="parts-vehicle-change-action" href={changeVehicleHref}>Change vehicle</Link>}
  />;
}

function formatGainRange(min: number | null, max: number | null, suffix: string) {
  if (min == null || max == null) return "Not documented";
  return min === max ? `+${min} ${suffix}` : `+${min}–${max} ${suffix}`;
}

function getAspiration(engine?: string | null) {
  if (!engine) return null;
  return /turbo|supercharg/i.test(engine) ? "Forced Induction" : "Naturally Aspirated";
}
