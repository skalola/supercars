"use client";

import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { DeveloperAccountNavigation } from "@/components/developers/DeveloperAccountNavigation";
import { SiteEmblem } from "@/components/site/SiteEmblem";
import { SITE_URL } from "@/lib/seo";

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <header className="home-header developer-topbar" onKeyDown={event => {
      if (event.key !== "Escape" || !open) return;
      if ((event.target as HTMLElement).closest(".site-account-menu.is-open")) return;
      setOpen(false);
      toggle.current?.focus();
    }}>
      <a className="home-skip" href="#developer-content">Skip to content</a>
      <div className="home-container home-header-inner">
        <div className="home-brand">
          <a className="home-brand-logo" href={SITE_URL} data-cta="header_main_site" aria-label="SupercarDash main site">
            <SiteEmblem />
          </a>
          <Link href="/developers" className="home-wordmark" data-cta="header_developer_home" aria-current={!segment ? "page" : undefined} onClick={() => setOpen(false)}>
            SupercarDash <small>Developers</small>
          </Link>
        </div>
        <button ref={toggle} type="button" className="developer-menu-toggle" aria-label="Developer menu" aria-expanded={open}
          aria-controls="developer-menu-panel" onClick={() => setOpen(current => !current)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d={open ? "m6 6 12 12M18 6 6 18" : "M4 6h16M4 12h16M4 18h16"} />
          </svg>
        </button>
        <div className="developer-menu-panel" id="developer-menu-panel" data-open={open}>
          <nav className="home-menu" aria-label="Developer platform" onClick={() => setOpen(false)}>
            <Link href="/developers/intelligence" data-cta="nav_intelligence" aria-current={segment === "intelligence" ? "page" : undefined}>Intelligence</Link>
            <Link href="/developers/assistant" data-cta="nav_sandbox" aria-current={segment === "assistant" ? "page" : undefined}>Sandbox</Link>
            <Link href="/developers/playground?mode=api" data-cta="nav_api_console" aria-current={segment === "api" || segment === "playground" ? "location" : undefined}>API</Link>
            <Link href="/developers/docs" data-cta="nav_docs" aria-current={segment === "docs" ? "page" : undefined}>Docs</Link>
            <Link href="/developers/pricing" data-cta="nav_pricing" aria-current={segment === "pricing" ? "page" : undefined}>Pricing</Link>
          </nav>
          <div className="home-account">
            <a href="/developers/playground?mode=pilot" className="home-button home-primary" data-cta="header_try_supercardash">Try now</a>
            <Suspense fallback={<div className="developer-user-account" aria-busy="true" />}>
              <DeveloperPageAccount returnPath={segment ? `/developers/${segment}` : "/developers"} onNavigate={() => setOpen(false)} />
            </Suspense>
          </div>
        </div>
      </div>
    </header>
  );
}

function DeveloperPageAccount({ returnPath, onNavigate }: { returnPath: string; onNavigate: () => void }) {
  const search = useSearchParams().toString();
  return <DeveloperAccountNavigation returnPath={search ? `${returnPath}?${search}` : returnPath} onNavigate={onNavigate} />;
}
