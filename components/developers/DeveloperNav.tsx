"use client";

import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { Suspense } from "react";
import { DeveloperAccountNavigation } from "@/components/developers/DeveloperAccountNavigation";
import { WorkspaceRail } from "@/components/agent-workspace/WorkspaceRail";

const links = [
  { name: "Intelligence", href: "/developers/intelligence", active: ["intelligence"], cta: "nav_intelligence" },
  { name: "Sandbox", href: "/developers/assistant", active: ["assistant"], cta: "nav_sandbox" },
  { name: "API console", href: "/developers/playground?mode=api", active: ["api", "playground"], cta: "nav_api_console" },
  { name: "Documentation", href: "/developers/docs", active: ["docs"], cta: "nav_docs" },
  { name: "Pricing", href: "/developers/pricing", active: ["pricing"], cta: "nav_pricing" },
];

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  return <WorkspaceRail id="developer-menu-panel" title="SupercarDash Agent">
    <a className="home-skip" href="#developer-content">Skip to content</a>
    <nav className="agent-rail-links" aria-label="Developer platform">
      <Link href="/developers" className="agent-rail-new" data-cta="header_developer_home" aria-current={!segment ? "page" : undefined}>Agent demo</Link>
      <span className="agent-rail-label">Platform</span>
      {links.map(link => <Link key={link.href} href={link.href} data-cta={link.cta}
        aria-current={segment && link.active.includes(segment) ? "page" : undefined}>{link.name}</Link>)}
      <Link href="/developers/playground?mode=pilot" data-cta="header_try_supercardash">Guided pilot</Link>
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
