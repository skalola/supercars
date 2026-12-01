/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { getMakerSiteCatalog } from "@/lib/maker-sites/catalog";
import { getMakerSiteConfig, MAKER_SITE_CONFIGS } from "@/lib/maker-sites/config";
import { projectPublicModelCatalogItem, type PublicModelCatalogItem } from "@/modules/vehicle-catalog/presentation/public-model-catalog";

type MakerSitePageProps = { params: Promise<{ makeSlug: string }> };

export const revalidate = 86_400;
export const dynamicParams = false;

export function generateStaticParams() {
  return MAKER_SITE_CONFIGS
    .filter((config) => config.enabled)
    .map((config) => ({ makeSlug: config.slug }));
}

export async function generateMetadata({ params }: MakerSitePageProps): Promise<Metadata> {
  const { makeSlug } = await params;
  const config = getMakerSiteConfig(makeSlug);
  if (!config) return {};
  return {
    title: `${config.displayName} Models Past and Present`,
    description: `Explore ${config.displayName} vehicles, specifications, ownership guidance, maintenance intelligence, market values, and compatible parts.`,
    alternates: { canonical: `https://${config.hostname}` },
  };
}

export default async function MakerSitePage({ params }: MakerSitePageProps) {
  const { makeSlug } = await params;
  const config = getMakerSiteConfig(makeSlug);
  if (!config?.enabled) notFound();

  const make = await getMakerSiteCatalog(makeSlug);
  if (!make) notFound();

  const models = make.models.map(projectPublicModelCatalogItem);
  const flagship = models.find((model) => model.slug === config.flagshipModelSlug) ?? models[0];
  const currentYear = new Date().getFullYear();
  const currentModels = models.filter((model) =>
    Boolean(model.production.startYear) && (!model.production.endYear || model.production.endYear >= currentYear - 2),
  );
  const heritageModels = models.filter((model) => model.production.endYear && model.production.endYear < currentYear - 2);
  const archiveModels = models.filter((model) => !model.production.startYear && !model.production.endYear);
  const style = { "--maker-accent": config.accent } as CSSProperties;

  return (
    <main className="maker-site" style={style}>
      <section className="maker-site-hero">
        {flagship?.heroImageUrl ? <img src={flagship.heroImageUrl} alt={`${make.name} ${flagship.name}`} /> : null}
        <div className="maker-site-hero-shade" />
        <div className="maker-site-hero-copy">
          {make.logoUrl ? <img className="maker-site-logo" src={make.logoUrl} alt={`${make.name} logo`} /> : null}
          <p>Brand Central</p>
          <h1>{flagship?.name || make.name}</h1>
          <span>Every {make.name} model, past and present, connected to ownership intelligence and parts.</span>
        <div className="maker-site-hero-actions">
          {flagship ? <Link href={`/models/${flagship.slug}`}>Explore {flagship.name}</Link> : null}
          <Link href="/mechanic">Ask the mechanic</Link>
        </div>
        </div>
      </section>

      <section className="maker-site-catalog" aria-labelledby="maker-catalog-title">
        <header>
          <div>
            <p>{make.name}</p>
            <h2 id="maker-catalog-title">Full Model Lineup</h2>
          </div>
          <span>{make.models.length} models</span>
        </header>
        <ModelSection title="Current Lineup" models={currentModels} />
        <ModelSection title="Heritage" models={heritageModels} />
        <ModelSection title="Model Archive" models={archiveModels} />
      </section>
    </main>
  );
}

type ModelCard = PublicModelCatalogItem;

function ModelSection({ title, models }: { title: string; models: ModelCard[] }) {
  if (models.length === 0) return null;
  return (
    <section className="maker-site-model-section">
      <h3>{title}</h3>
      <div className="maker-site-model-grid">
        {models.map((model) => (
          <Link key={model.slug} href={`/models/${model.slug}`} className="maker-site-model-card">
            <span className="maker-site-model-copy">
              <small>{model.productionLabel}</small>
              <strong>{model.name}</strong>
              <span>{model.category || model.bodyStyle || "Performance vehicle"}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
