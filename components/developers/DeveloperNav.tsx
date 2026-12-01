"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

const links = [
  ["Assistant", "assistant", ["assistant", "workflows"]],
  ["Data", "data", ["data"]],
  ["Results", "results", ["results", "evaluate", "pilots"]],
  ["API", "api", ["api", "docs", "playground", "integrations", "console", "billing"]],
] as const;

export function DeveloperNav() {
  const activeSegment = useSelectedLayoutSegment();

  return (
    <nav className="developer-nav" aria-label="Developer platform">
      <Link className="developer-wordmark" href="/developers">
        <span>Developer Platform</span>
        <small>Automotive intelligence</small>
      </Link>
      <div className="developer-nav-links">
        {links.map(([label, segment, sections]) => (
          <Link key={label} href={`/developers/${segment}`} aria-current={activeSegment === segment ? "page" : sections.some((section) => section === activeSegment) ? "location" : undefined}>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
