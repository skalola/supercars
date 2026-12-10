"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { agentDemoReplayHash } from "@/components/developers/demo-navigation";
import { DEVELOPER_ORIGIN, getCanonicalDeveloperPath, isDeveloperPath } from "@/lib/developer-host";
import { SITE_CONTACT_EMAIL, SITE_URL } from "@/lib/seo";

const footerLinks = [
  ["Product", [
    ["Developers", "/developers"],
    ["Agent demo", agentDemoReplayHash],
    ["Adaptive Intelligence", "/developers/intelligence"],
    ["API Console", "/developers/playground?mode=api"],
    ["Documentation", "/developers/docs"],
    ["Pricing", "/developers/pricing"],
  ]],
  ["Legal", [
    ["Privacy Policy", "/legal/privacy"],
    ["Terms of Use", "/legal/terms"],
    ["Financial Privacy Notice", "/legal/financial-privacy"],
  ]],
  ["Contact", [
    ["About SupercarDash", `${SITE_URL}/about`],
    ["Email our team", `mailto:${SITE_CONTACT_EMAIL}`],
  ]],
] as const;

function footerHref(href: string, developer: boolean, segment: string | null) {
  if (href.startsWith("#")) {
    if (!developer) return `${DEVELOPER_ORIGIN}/${href}`;
    return segment ? `/developers${href}` : href;
  }
  if (!developer && isDeveloperPath(href)) return DEVELOPER_ORIGIN + getCanonicalDeveloperPath(href);
  if (developer && href.startsWith("/legal/")) return SITE_URL + href;
  return href;
}

export function SiteFooter({ year, developer = false }: { year: number; developer?: boolean }) {
  const segment = useSelectedLayoutSegment();
  if (developer ? !segment : segment === "developers") return null;

  return (
    <footer className="site-footer">
      <div className="site-footer-layout">
        <nav className="site-footer-links" aria-label="Footer">
          {footerLinks.map(([group, links]) => (
            <div key={group}>
              <h2>{group}</h2>
              {links.map(([label, href]) => (
                <a
                  key={label}
                  href={footerHref(href, developer, segment)}
                  data-cta={`footer_${label.toLowerCase().replaceAll(" ", "_")}`}
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="site-footer-bottom">
          <span>© {Math.max(year, 2027)} Supercar Dash. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
