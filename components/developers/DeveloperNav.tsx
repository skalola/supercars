"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

const links = [
  ["Playground", "assistant", ["assistant", "playground", "workflows"]],
  ["Workspace", "console", ["console", "data", "results", "billing", "pilots", "evaluate", "integrations"]],
  ["API docs", "docs", ["api", "docs"]],
] as const;

export function DeveloperNav() {
  const segment = useSelectedLayoutSegment();
  return (
    <nav className="developer-nav" aria-label="Developer platform">
      <Link className="developer-wordmark" href="/developers" aria-current={!segment ? "page" : undefined}>
        <span>SupercarDash Developers</span>
      </Link>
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
