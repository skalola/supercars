"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { Suspense, useState } from "react";
import { DeveloperAccountNavigation } from "@/components/developers/DeveloperAccountNavigation";
import { WorkspaceRail } from "@/components/agent-workspace/WorkspaceRail";
import { SiteEmblem } from "@/components/site/SiteEmblem";
import { SITE_URL } from "@/lib/seo";

const links = [
  { name: "Intelligence", href: "/developers/intelligence", active: ["intelligence"], cta: "nav_intelligence" },
  { name: "API console", href: "/developers/playground?mode=api", active: ["api", "playground", "assistant"], cta: "nav_api_console" },
  { name: "Documentation", href: "/developers/docs", active: ["docs"], cta: "nav_docs" },
  { name: "Pricing", href: "/developers/pricing", active: ["pricing"], cta: "nav_pricing" },
];

const documentationSections = [
  ["authentication", "Authentication"],
  ["resolution", "Vehicle resolution"],
  ["fitment", "Fitment evaluation"],
  ["orchestration", "Intelligence evaluation"],
  ["batch", "Bounded batches"],
  ["sandbox", "Sandbox limits"],
  ["errors", "Errors and quotas"],
] as const;

function DocumentationNavigation({ active }: { active: boolean }) {
  const [expanded, setExpanded] = useState(active);

  return <div className="developer-doc-nav">
    <div className="developer-doc-nav-row">
      <Link href="/developers/docs" data-cta="nav_docs" aria-current={active ? "page" : undefined}>Documentation</Link>
      <button type="button" aria-label={expanded ? "Hide documentation sections" : "Show documentation sections"}
        aria-expanded={expanded} aria-controls="developer-doc-sections" onClick={() => setExpanded(value => !value)}>
        <span aria-hidden="true">{expanded ? "⌃" : "⌄"}</span>
      </button>
    </div>
    <ul id="developer-doc-sections" className="developer-doc-subnav" hidden={!expanded}>
      {documentationSections.map(([id, title]) => <li key={id}><a href={active ? `#${id}` : `/developers/docs#${id}`}>{title}</a></li>)}
    </ul>
  </div>;
}

function DeveloperRailBrand() {
  return <div className="developer-rail-brand">
    <a className="developer-rail-emblem" href={SITE_URL} aria-label="SupercarDash main site" data-cta="header_main_site"><SiteEmblem /></a>
    <Link href="/developers" className="developer-rail-wordmark" aria-label="SupercarDash Developers home" data-cta="header_developer_home">
      <Image src="/images/supercar-dash-wordmark.svg" alt="" width={360} height={78} loading="eager" unoptimized />
      <span>Developers</span>
    </Link>
  </div>;
}

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  return <WorkspaceRail id="developer-menu-panel" title="SupercarDash Agent" brand={<DeveloperRailBrand />}>
    <a className="home-skip" href="#developer-content">Skip to content</a>
    <nav className="agent-rail-links" aria-label="Developer platform">
      <Link href="/developers" className="agent-rail-new" data-cta="header_developer_home" aria-current={!segment ? "page" : undefined}>Agent demo</Link>
      {links.map(link => link.cta === "nav_docs"
        ? <DocumentationNavigation key={`docs-${segment === "docs"}`} active={segment === "docs"} />
        : <Link key={link.href} href={link.href} data-cta={link.cta}
        aria-current={segment && link.active.includes(segment) ? "page" : undefined}>{link.name}</Link>)}
    </nav>
    <div className="agent-rail-account">
      <Suspense fallback={<div className="developer-user-account" aria-busy="true" />}>
        <DeveloperPageAccount returnPath={segment ? `/developers/${segment}` : "/developers"} />
      </Suspense>
    </div>
  </WorkspaceRail>;
}

function DeveloperPageAccount({ returnPath }: { returnPath: string }) {
  const search = useSearchParams().toString();
  return <DeveloperAccountNavigation returnPath={search ? `${returnPath}?${search}` : returnPath} />;
}
