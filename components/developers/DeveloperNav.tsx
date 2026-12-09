"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { Suspense, useSyncExternalStore } from "react";
import { DeveloperAccountNavigation } from "@/components/developers/DeveloperAccountNavigation";
import { SITE_URL } from "@/lib/seo";

function subscribeToHashChanges(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  const homePrefix = segment ? "/developers" : "";
  const pricingSelected = useSyncExternalStore(subscribeToHashChanges, () => window.location.hash === "#pricing", () => false);

  return (
    <header className="home-header">
      <a className="home-skip" href="#developer-content">Skip to content</a>
      <div className="home-container home-header-inner">
        <div className="home-brand">
          <a className="home-brand-logo" href={SITE_URL} data-cta="header_main_site" aria-label="SupercarDash main site">
            <Image src="/images/developer-mark.webp" alt="" width={30} height={30} unoptimized />
          </a>
          <Link href="/developers" className="home-wordmark" data-cta="header_developer_home" aria-current={!segment ? "page" : undefined}>
            SupercarDash <small>Developers</small>
          </Link>
        </div>
        <nav className="home-menu" aria-label="Developer platform">
          <Link href="/developers/assistant" data-cta="nav_sandbox" aria-current={segment === "assistant" ? "page" : undefined}>Sandbox</Link>
          <Link href="/developers/playground?mode=api" data-cta="nav_api_console" aria-current={segment === "api" || segment === "playground" ? "location" : undefined}>API</Link>
          <Link href="/developers/docs" data-cta="nav_docs" aria-current={segment === "docs" ? "page" : undefined}>Docs</Link>
          <a href={`${homePrefix}#pricing`} data-cta="nav_pricing" aria-current={!segment && pricingSelected ? "location" : undefined}>Pricing</a>
        </nav>
        <div className="home-account">
          <a href={`${homePrefix}#pilot`} className="home-button home-primary" data-pilot="" data-cta="header_pilot">Request pilot</a>
          <Suspense fallback={<div className="developer-user-account" aria-busy="true" />}>
            <DeveloperPageAccount returnPath={segment ? `/developers/${segment}` : "/developers"} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

function DeveloperPageAccount({ returnPath }: { returnPath: string }) {
  const search = useSearchParams().toString();
  return <DeveloperAccountNavigation returnPath={search ? `${returnPath}?${search}` : returnPath} />;
}
