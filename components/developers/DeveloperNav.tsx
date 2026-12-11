"use client";

import Image from "next/image";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { SITE_URL } from "@/lib/seo";

const links = [
  ["Playground", "assistant", ["assistant", "playground", "workflows"]],
  ["Workspace", "console", ["console", "data", "results", "billing", "pilots", "evaluate", "integrations", "setup"]],
  ["API docs", "docs", ["api", "docs"]],
] as const;

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  return (
    <nav className="developer-nav" aria-label="Developer platform">
      <div className="developer-brand">
        <a className="developer-main-site" href={SITE_URL} aria-label="SupercarDash main site">
          <Image src="/images/supercar-dash-icon.png" alt="" width={32} height={32} />
        </a>
        <Link className="developer-wordmark" href="/developers" aria-current={!segment ? "page" : undefined}>
          <span>SupercarDash Developers</span>
        </Link>
      </div>
      <div className="developer-nav-links">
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
      </div>
    </nav>
  );
}
