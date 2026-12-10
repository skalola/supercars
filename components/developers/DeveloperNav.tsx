"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { Suspense, useState } from "react";
import { adaptiveDemoClients, agentDemoReplayEvent, agentDemoReplayHash, agentDemoTopics } from "./demo-navigation";
import { DeveloperAccountNavigation } from "@/components/developers/DeveloperAccountNavigation";
import { WorkspaceRail } from "@/components/agent-workspace/WorkspaceRail";
import { SiteEmblem } from "@/components/site/SiteEmblem";
import { SITE_URL } from "@/lib/seo";

const documentationSections = [
  { id: "authentication", label: "Authentication" },
  { id: "resolution", label: "Vehicle resolution" },
  { id: "fitment", label: "Fitment evaluation" },
  { id: "orchestration", label: "Intelligence evaluation" },
  { id: "batch", label: "Bounded batches" },
  { id: "sandbox", label: "Sandbox limits" },
  { id: "errors", label: "Errors and quotas" },
] as const;

function DeveloperNavGroup({ id, name, listLabel, href, cta, active, items, playFragment }: {
  id: string; name: string; listLabel: string; href: string; cta: string; active: boolean;
  items: readonly { id: string; label: string }[]; playFragment?: string;
}) {
  const [expanded, setExpanded] = useState(active);

  return <div className="developer-doc-nav">
    <div className="developer-doc-nav-row">
      {playFragment ? <a href={active ? playFragment : `${href}${playFragment}`} data-cta={cta}
        aria-current={active ? "page" : undefined} onClick={event => {
          if (!active || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          if (window.location.hash !== playFragment) window.history.pushState(null, "", playFragment);
          window.dispatchEvent(new Event(agentDemoReplayEvent));
        }}>{name}</a> : <Link href={href} data-cta={cta} aria-current={active ? "page" : undefined}>{name}</Link>}
      <button type="button" aria-label={`${expanded ? "Hide" : "Show"} ${listLabel}`}
        aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>
        <span aria-hidden="true">{expanded ? "⌃" : "⌄"}</span>
      </button>
    </div>
    <ul id={id} className="developer-doc-subnav" hidden={!expanded}>
      {items.map(item => {
        const fragment = `#${item.id}`;
        return <li key={item.id}><a href={active ? fragment : `${href}${fragment}`} onClick={event => {
          if (!active || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.location.hash !== fragment) return;
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        }}>{item.label}</a></li>;
      })}
    </ul>
  </div>;
}

function DeveloperRailBrand() {
  return <div className="developer-rail-brand">
    <Link href="/developers" className="developer-rail-wordmark" aria-label="SupercarDash Developers home" data-cta="header_developer_home">
      <Image src="/images/supercar-dash-wordmark.svg" alt="" width={360} height={78} loading="eager" unoptimized />
      <span>Developers</span>
    </Link>
    <a className="developer-rail-emblem" href={SITE_URL} aria-label="SupercarDash main site" data-cta="header_main_site"><SiteEmblem /></a>
  </div>;
}

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  return <WorkspaceRail id="developer-menu-panel" title="SupercarDash Agent" brand={<DeveloperRailBrand />}>
    <a className="home-skip" href="#developer-content">Skip to content</a>
    <nav className="agent-rail-links" aria-label="Developer platform">
      <DeveloperNavGroup key={`agent-${!segment}`} id="developer-agent-topics" name="Agent demo" listLabel="agent demo topics"
        href="/developers" cta="header_developer_home" active={!segment} items={agentDemoTopics} playFragment={agentDemoReplayHash} />
      <DeveloperNavGroup key={`intelligence-${segment === "intelligence"}`} id="developer-intelligence-clients" name="Adaptive Intelligence"
        listLabel="adaptive intelligence client types" href="/developers/intelligence" cta="nav_intelligence"
        active={segment === "intelligence"} items={adaptiveDemoClients} />
      <Link href="/developers/playground?mode=api" data-cta="nav_api_console"
        aria-current={segment && ["api", "playground", "assistant"].includes(segment) ? "page" : undefined}>API console</Link>
      <DeveloperNavGroup key={`docs-${segment === "docs"}`} id="developer-doc-sections" name="Documentation"
        listLabel="documentation sections" href="/developers/docs" cta="nav_docs" active={segment === "docs"} items={documentationSections} />
      <Link href="/developers/pricing" data-cta="nav_pricing" aria-current={segment === "pricing" ? "page" : undefined}>Pricing</Link>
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
