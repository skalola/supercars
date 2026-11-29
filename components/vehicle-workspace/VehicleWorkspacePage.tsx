/* eslint-disable @next/next/no-img-element */
import type { CSSProperties, ReactNode } from "react";
import type { VehicleWorkspacePageView } from "@/modules/vehicle-workspace/application/vehicle-workspace-loader";
import { safeJsonLd } from "@/lib/seo";
import { VehicleUserStateProvider } from "@/components/garage/VehicleUserState";
import { BuildSheetPanel } from "./BuildSheetPanel";
import { MaintenancePanel } from "./MaintenancePanel";
import { MarketIntelligencePanel } from "./MarketIntelligencePanel";
import { PassportCard } from "./PassportCard";
import { RecommendedPartsPanel } from "./RecommendedPartsPanel";
import { ServiceRecordsPanel } from "./ServiceRecordsPanel";
import { VehicleWorkspace, VehicleWorkspaceDashboard } from "./VehicleWorkspace";
import { VehicleWorkspaceNavigation } from "./VehicleWorkspaceNavigation";

export function VehicleWorkspacePage({ view, userActions, statusAlert, serviceActions }: {
  view: VehicleWorkspacePageView;
  userActions: ReactNode;
  statusAlert: ReactNode;
  serviceActions: ReactNode;
}) {
  const heroStyle = view.heroImageUrl ? ({ "--vehicle-passport-hero-image": `url("${view.heroImageUrl}")` } as CSSProperties) : undefined;
  const kicker = view.status === "CLAIMED" ? "Claimed Garage" : view.actions.listing ? "Market Listing" : "Vehicle Passport";
  return <VehicleUserStateProvider vin={view.vin}><VehicleWorkspace surface="vehicle">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(view.jsonLd) }} />
    <section className={`vehicle-intelligence-hero${view.hasOwnerPhotos ? " has-owner-photo" : ""}`} style={heroStyle}>
      <div className="vehicle-intelligence-hero-shade" aria-hidden="true" />
      <div className="vehicle-intelligence-hero-copy">
        <span className="vehicle-intelligence-kicker">{kicker}</span><h1>{view.title}</h1>
        <div className="vehicle-intelligence-meta">
          {view.actions.listing ? <span className="is-sale">For Sale</span> : null}<span>VIN {view.vin}</span>
          {view.status === "CLAIMED" ? <span className="is-verified">VIN Verified</span> : null}{view.trim ? <span>{view.trim}</span> : null}
        </div>
        <div className="vehicle-intelligence-hero-stats" aria-label="Vehicle hero stats">{view.stats.map((stat) => <article key={stat.label}><span>{stat.label}</span><strong>{stat.value}{stat.suffix ? <small>{stat.suffix}</small> : null}</strong></article>)}</div>
        {view.galleryPreviewImages.length > 0 ? <div className="vehicle-intelligence-thumbs" aria-label="Vehicle photo thumbnails">{view.galleryPreviewImages.map((image) => <img key={image.id} src={image.src} alt="" loading="lazy" />)}</div> : null}
      </div>
      {userActions}
    </section>
    {statusAlert}
    <VehicleWorkspaceNavigation basePath={`/vehicle/${view.vin}`} surface="vehicle">
    <VehicleWorkspaceDashboard>
      <div className="vehicle-intelligence-main-column" data-workspace-views="history market service">
        <div data-workspace-widget="passport" data-workspace-views="history">
        <PassportCard view={view.passport} />
        </div>
        <div data-workspace-widget="market" data-workspace-views="market">
        <MarketIntelligencePanel modelId={view.modelId} view={view.market} inventoryHref={view.inventoryHref} />
        </div>
        <div data-workspace-widget="service-records" data-workspace-views="service">
        <ServiceRecordsPanel records={view.serviceRecords} actions={serviceActions} />
        </div>
      </div>
      <aside className="vehicle-intelligence-side-column" data-workspace-views="service build">
        <div data-workspace-widget="maintenance" data-workspace-views="service">
        <MaintenancePanel {...view.maintenance} />
        </div>
        <div data-workspace-widget="build-sheet" data-workspace-views="build">
        <BuildSheetPanel rows={view.buildRows} performance={view.buildPerformance} />
        </div>
        <div data-workspace-widget="parts" data-workspace-views="build">
        <RecommendedPartsPanel title="Next Recommended Parts" browseHref={view.partsHref} browseLabel="View Parts Store" items={view.recommendedParts} variant="VEHICLE" emptyState={<p className="vehicle-intelligence-empty">No current verified eBay offers are available for the recommended upgrades.</p>} />
        </div>
      </aside>
    </VehicleWorkspaceDashboard>
    </VehicleWorkspaceNavigation>
  </VehicleWorkspace></VehicleUserStateProvider>;
}
