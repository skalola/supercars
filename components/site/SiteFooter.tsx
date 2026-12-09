"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { contactEmail } from "@/app/developers/homepage-config";
import { useNavigationSession } from "@/components/site/use-navigation-session";
import { loginHref } from "@/lib/auth/return-to";
import { DEVELOPER_ORIGIN, getCanonicalDeveloperPath, isDeveloperPath } from "@/lib/developer-host";
import { SITE_URL } from "@/lib/seo";

const footerLinks = [
  ["Product", [
    ["Developer Portal", "/developers"],
    ["Vehicle configuration", "#product"],
    ["Benchmarks", "#benchmarks"],
    ["Guided pilot", "#integration"],
    ["API console", "/developers/playground?mode=api"],
    ["Workspace", "/developers/console"],
    ["API docs", "/developers/docs"],
  ]],
  ["Company", [
    ["SupercarDash", SITE_URL],
    ["Use cases", "#use-cases"],
  ]],
  ["Security", [
    ["Model card and oversight", "#model-card"],
    ["Knowledge verification", "#brain"],
  ]],
  ["Legal", [
    ["Privacy policy", "/legal/privacy"],
    ["Terms of use", "/legal/terms"],
    ["Financial privacy", "/legal/financial-privacy"],
  ]],
  ["Contact", [
    ["Request a pilot", "#pilot"],
    ["Email our team", `mailto:${contactEmail}`],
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
  if (!session) return null;
  return (
    <a
      href={session.isSignedIn ? workspaceHref : loginHref(workspacePath)}
      data-cta={session.isSignedIn ? "footer_workspace" : "footer_sign_in"}
    >
      {session.isSignedIn ? "Workspace" : "Sign in"}
    </a>
  );
}

export function SiteFooter({ year, developer = false }: { year: number; developer?: boolean }) {
  const segment = useSelectedLayoutSegment();
  if (!developer && segment === "developers") return null;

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
                  data-pilot={developer && href === "#pilot" ? "" : undefined}
                  data-cta={`footer_${label.toLowerCase().replaceAll(" ", "_")}`}
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="site-footer-bottom">
          <span>© {year} Smartware Labs d/b/a SupercarDash. All rights reserved.</span>
          <FooterAccount workspaceHref={footerHref(workspacePath, developer, segment)} />
        </div>
      </div>
    </footer>
  );
}
