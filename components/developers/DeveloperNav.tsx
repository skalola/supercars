"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams, useSelectedLayoutSegment } from "next/navigation";
import { Suspense } from "react";
import { DeveloperAccountNavigation } from "@/components/developers/DeveloperAccountNavigation";
import { SITE_URL } from "@/lib/seo";

const links = [
  ["Sandbox", "assistant", ["assistant", "playground", "workflows"]],
  ["Workspace", "console", ["console", "data", "results", "billing", "pilots", "evaluate", "integrations"]],
  ["API docs", "docs", ["api", "docs"]],
] as const;

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  if (!segment) return null;

  return (
    <header className="developer-nav">
      <div className="developer-brand">
        <a className="developer-main-site" href={SITE_URL} aria-label="SupercarDash main site">
          <Image src="/images/supercar-dash-icon.png" alt="" width={32} height={32} />
        </a>
        <Link className="developer-wordmark" href="/developers">
          <span>SupercarDash Developers</span>
        </Link>
      </div>
      <nav className="developer-nav-links" aria-label="Developer platform">
        {links.map(([label, slug, sections]) => (
          <Link
            key={slug}
            href={`/developers/${slug}`}
            aria-current={
              segment === slug ? "page" : sections.some((item) => item === segment) ? "location" : undefined
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      <Suspense fallback={<div className="developer-user-account" aria-busy="true" />}>
        <DeveloperPageAccount segment={segment} />
      </Suspense>
    </header>
  );
}

function DeveloperPageAccount({ segment }: { segment: string }) {
  const search = useSearchParams().toString();
  const returnPath = `/developers/${segment}${search ? `?${search}` : ""}`;
  return <DeveloperAccountNavigation returnPath={returnPath} />;
}
