"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import { DEVELOPER_ORIGIN, getCanonicalDeveloperPath, isDeveloperPath } from "@/lib/developer-host";
import { SITE_CONTACT_EMAIL, SITE_URL } from "@/lib/seo";

const footerLinks = [
  ["Product", [
    ["Developer Portal", "/developers"],
    ["Vehicle configuration", "#product"],
    ["Evaluation methodology", "/developers/docs#orchestration"],
    ["Intelligence in Action", "/developers/playground?mode=pilot"],
    ["API console", "/developers/playground?mode=api"],
    ["Workspace", "/developers/console"],
    ["API docs", "/developers/docs"],
  ]],
  ["Company", [
    ["SupercarDash", `${SITE_URL}/about`],
    ["Use cases", "/developers/intelligence"],
    ["Pricing", "/developers/pricing"],
  ]],
  ["Security", [
    ["API access controls", "/developers/docs#authentication"],
    ["Fitment coverage", "/developers/docs#fitment"],
  ]],
  ["Legal", [
    ["Privacy policy", "/legal/privacy"],
    ["Terms of use", "/legal/terms"],
    ["Financial privacy", "/legal/financial-privacy"],
  ]],
  ["Contact", [
    ["Try SupercarDash", "/developers/playground?mode=pilot"],
    ["Email our team", `mailto:${SITE_CONTACT_EMAIL}`],
  ]],
] as const;

const workspacePath = "/developers/console";

function footerHref(href: string, developer: boolean, segment: string | null) {
  if (href.startsWith("#")) {
    if (!developer) return `${DEVELOPER_ORIGIN}/${href}`;
    return segment ? `/developers${href}` : href;
  }
  if (!developer && isDeveloperPath(href)) return DEVELOPER_ORIGIN + getCanonicalDeveloperPath(href);
  if (developer && href.startsWith("/legal/")) return SITE_URL + href;
  return href;
}

function FooterAccount({ workspaceHref }: { workspaceHref: string }) {
  const session = useNavigationSession();
  if (!session?.isSignedIn) return null;
  return <a href={workspaceHref} data-cta="footer_workspace">Workspace</a>;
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
          <FooterAccount workspaceHref={footerHref(workspacePath, developer, segment)} />
        </div>
      </div>
    </footer>
  );
}
