"use client";

import Image from "next/image";
import Link from "next/link";
import { type ReactNode } from "react";
import { ClaimVinButton } from "@/components/garage/ClaimVinButton";
import { usePrivateViewer } from "@/components/site/use-private-viewer";
import type { HomepageGarageVehicle, HomepageSummary } from "@/lib/garage/homepage-summary";

export function HomepageGarageSummary({ initialSummary }: { initialSummary: HomepageSummary }) {
  const { data } = usePrivateViewer<HomepageSummary>("/api/account/homepage-summary");
  const summary = data ?? initialSummary;

  return (
    <>
      <div className="garage-home-kpis" aria-label="Garage status">
        <KpiCard label={summary.garageValueLabel} value={formatCurrency(summary.garageValue)} detail="Your owned vehicles" icon="$" href="/garage" />
        <KpiCard label="Most Expensive" value={formatCurrency(summary.mostExpensiveValue)} detail={summary.mostExpensiveLabel} icon="M" href={summary.mostExpensiveHref} />
        <KpiCard label="Highest HP" value={summary.fastestCarValue} detail={summary.fastestCarLabel} icon="HP" href={summary.fastestCarHref} />
      </div>
      <GarageRail
        ownedVehicles={summary.ownedVehicles}
        dreamVehicles={summary.dreamVehicles}
        previousVehicles={summary.previousVehicles}
      />
    </>
  );
}

function KpiCard({ label, value, detail, icon, href }: { label: string; value: string; detail: string; icon: string; href?: string | null }) {
  const content = <><span className="garage-home-kpi-icon" aria-hidden="true">{icon}</span><div><span>{label}</span><strong>{value}</strong><p>{detail}</p></div></>;
  return href ? <Link href={href} className="garage-home-kpi is-link">{content}</Link> : <article className="garage-home-kpi">{content}</article>;
}

function GarageRail({ ownedVehicles, dreamVehicles, previousVehicles }: { ownedVehicles: HomepageGarageVehicle[]; dreamVehicles: HomepageGarageVehicle[]; previousVehicles: HomepageGarageVehicle[] }) {
  return (
    <div className="garage-home-rail" aria-label="Garage collection">
      <GarageRailGroup title="Owned" vehicles={ownedVehicles} emptyText="Claim your first car" emptyHref="/garage" emptyAction={<ClaimVinButton label="Claim your first car" className="garage-home-empty-card" variant="empty" />} />
      <GarageRailGroup title="Dream Garage" vehicles={dreamVehicles} emptyText="Explore makes and models" emptyHref="/makes" wide carousel />
      <GarageRailGroup title="Previously Owned" vehicles={previousVehicles} emptyText="Add cars to dream garage" emptyHref="/makes" />
    </div>
  );
}

function GarageRailGroup({ title, vehicles, emptyText, emptyHref, emptyAction, wide = false, carousel = false }: { title: string; vehicles: HomepageGarageVehicle[]; emptyText: string; emptyHref: string; emptyAction?: ReactNode; wide?: boolean; carousel?: boolean }) {
  const visibleVehicles = vehicles.slice(0, carousel ? 10 : wide ? 3 : 1);
  const carouselVehicles = carousel && visibleVehicles.length > 1 ? [...visibleVehicles, ...visibleVehicles] : visibleVehicles;
  return (
    <section className={`garage-home-rail-group${wide ? " wide" : ""}${carousel ? " is-carousel" : ""}`}>
      <div className="garage-home-rail-heading"><span>{title}</span></div>
      {visibleVehicles.length > 0 ? (
        <div className="garage-home-rail-cards"><div className={`garage-home-rail-track${carousel ? "" : " is-static"}`}>
          {carouselVehicles.map((vehicle, index) => (
            <Link key={`${vehicle.id}:${index}`} href={vehicle.href} className="garage-home-car-card">
              <div className="garage-home-car-image">{vehicle.imageUrl ? <Image src={vehicle.imageUrl} alt="" fill sizes="(max-width: 760px) 74vw, 260px" unoptimized /> : null}</div>
              <div><span>{vehicle.eyebrow}</span><strong>{vehicle.label}</strong><p>{vehicle.meta}</p></div>
            </Link>
          ))}
        </div></div>
      ) : emptyAction || <Link href={emptyHref} className="garage-home-empty-card">{emptyText}</Link>}
    </section>
  );
}

function formatCurrency(value: number | null) {
  if (!value) return "Pending";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0, notation: value >= 10_000_000 ? "compact" : "standard" }).format(value);
}
