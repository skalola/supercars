"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

const links = [
  ["Overview", null],
  ["Documentation", "docs"],
  ["Playground", "playground"],
  ["Evaluation", "evaluate"],
  ["Pilots", "pilots"],
  ["Integrations", "integrations"],
  ["Console", "console"],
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
        {links.map(([label, segment]) => (
          <Link key={label} href={segment ? `/developers/${segment}` : "/developers"} aria-current={activeSegment === segment ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
