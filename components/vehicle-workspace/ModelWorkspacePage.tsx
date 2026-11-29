/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import { ModelUserActions } from "@/components/garage/ModelUserActions";
import type { ModelWorkspaceView } from "@/modules/vehicle-workspace/application/model-workspace-loader";
import { safeJsonLd } from "@/lib/seo";
import { MarketIntelligencePanel } from "./MarketIntelligencePanel";
import { ModelFamilyTimeline, ModelHistoryCard } from "./ModelHistory";
import { PassportCard } from "./PassportCard";
import { RecommendedPartsPanel } from "./RecommendedPartsPanel";
import { VehicleWorkspace, VehicleWorkspaceDashboard, VehicleWorkspaceStats } from "./VehicleWorkspace";
import { VehicleWorkspaceNavigation } from "./VehicleWorkspaceNavigation";

export function ModelWorkspacePage({ view }: { view: ModelWorkspaceView }) {
  return <VehicleWorkspace surface="model">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(view.jsonLd) }} />
    <section className="model-intelligence-hero">
      <div className="vehicle-intelligence-hero-shade" aria-hidden="true" />
      <div className="vehicle-intelligence-hero-copy model-intelligence-hero-copy">
        <Link className="vehicle-intelligence-kicker model-back-link" href={`/make/${view.make.slug}`}>All {view.make.name} Models</Link>
        <div className="model-intelligence-make-row">{view.make.logoUrl ? <img src={view.make.logoUrl} alt="" loading="lazy" /> : null}<span>{view.make.name}</span></div>
        <h1 className={view.titleDensity} aria-label={view.title}><span className="model-intelligence-title-make">{view.make.name}</span><span className="model-intelligence-title-model">{view.model.name}</span></h1>
        <div className="vehicle-intelligence-meta">{view.heroMeta.map((value) => <span key={value}>{value}</span>)}</div>
        {view.model.description ? <p>{view.model.description}</p> : null}
        {view.hero.credit ? <small className="model-intelligence-image-credit">Image: {view.hero.creditUrl ? <Link href={view.hero.creditUrl} target="_blank" rel="noreferrer">{view.hero.credit}</Link> : view.hero.credit}</small> : null}
      </div>
      <div className="model-intelligence-hero-media">
        {view.hero.image ? <Image src={view.hero.image.url} alt="" fill sizes="(max-width: 980px) 100vw, 70vw" style={{ objectFit: "cover" }} priority unoptimized />
          : <div className="model-intelligence-hero-fallback"><strong>{view.make.name}</strong><span>{view.model.name}</span></div>}
        {view.hero.galleryImages.length > 0 ? <div className="model-intelligence-image-strip" aria-label="Additional model images">{view.hero.galleryImages.map((image, index) => {
          const href = image.attributionUrl || image.sourceUrl || null;
          const label = `${view.title} image ${index + 2}`;
          const content = <img src={image.url} alt={label} loading="lazy" />;
          return href ? <Link key={image.id ?? image.url} href={href} target="_blank" rel="noreferrer" aria-label={`${label} source`}>{content}</Link> : <span key={image.id ?? image.url}>{content}</span>;
        })}</div> : null}
      </div>
      <ModelUserActions modelId={view.id} returnPath={view.returnPath} partsHref={view.partsHref} />
    </section>
    <VehicleWorkspaceStats className="model-intelligence-stat-strip" aria-label="Model stats">{view.heroStats.map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</VehicleWorkspaceStats>
    <VehicleWorkspaceNavigation basePath={view.returnPath} surface="model">
    <VehicleWorkspaceDashboard className="model-intelligence-dashboard">
      <div className="vehicle-intelligence-main-column" data-workspace-views="history market">
        <div data-workspace-widget="history" data-workspace-views="history">
        {view.model.description ? <ModelHistoryCard makeName={view.make.name} description={view.model.description} /> : null}
        <ModelFamilyTimeline title={view.title} items={view.family} />
        <PassportCard view={view.passport} />
        </div>
        <div data-workspace-widget="market" data-workspace-views="market">
        <MarketIntelligencePanel modelId={view.id} view={view.market} className="model-intelligence-market-card" chartClassName="model-intelligence-market-chart" emptyState={<ModelEmptyState title="Market data is building" detail="SUPERCAR DASH needs source-backed listings or sold comps before this model gets a market range." actionHref="/makes" actionLabel="Explore Models" />} />
        </div>
      </div>
      <aside className="vehicle-intelligence-side-column" data-workspace-views="service build">
        <div data-workspace-widget="maintenance" data-workspace-views="service">
        <section className="vehicle-intelligence-card model-intelligence-maintenance-card">
          <div className="vehicle-intelligence-card-heading"><span>Maintenance Intelligence</span><strong>{view.maintenanceRuleCount > 0 ? `${view.maintenanceRuleCount} rules` : "Model Guide"}</strong></div>
          {view.maintenance.length > 0 ? <div className="model-intelligence-rule-list">{view.maintenance.map((rule) => <article key={rule.id}><strong>{rule.serviceName}</strong><span>{rule.intervalLabel}</span>{rule.description ? <small>{rule.description}</small> : null}</article>)}</div>
            : <ModelEmptyState title="No model-specific rules yet" detail="Claim a VIN to personalize service timing, records, and shop routing for this model." actionHref={`/claim/${view.id}`} actionLabel="Claim This Car" />}
        </section>
        </div>
        <div data-workspace-widget="parts" data-workspace-views="build">
        <RecommendedPartsPanel title="Recommended Parts" browseHref={view.partsHref} browseLabel="View Parts" items={view.recommendedParts} variant="MODEL" emptyState={<ModelEmptyState title="Parts fitment is pending" detail="Open the parts store with this make and model selected to browse universal and compatible categories." actionHref={view.partsHref} actionLabel="View Parts Store" />} />
        </div>
      </aside>
    </VehicleWorkspaceDashboard>
    </VehicleWorkspaceNavigation>
  </VehicleWorkspace>;
}

function ModelEmptyState({ title, detail, actionHref, actionLabel }: { title: string; detail: string; actionHref: string; actionLabel: string }) {
  return <div className="model-intelligence-empty-state"><strong>{title}</strong><p>{detail}</p><Link href={actionHref}>{actionLabel}</Link></div>;
}
