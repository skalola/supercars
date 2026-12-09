"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { contactEmail } from "@/app/developers/homepage-config";
import { DeveloperAccountLink } from "@/components/developers/homepage/DeveloperAccountLink";

const footerLinks = [
  ["Product", [
    ["Vehicle configuration", "#product"],
    ["Benchmarks", "#benchmarks"],
    ["Guided pilot", "#integration"],
    ["API console", "/developers/playground?mode=api"],
    ["Workspace", "/developers/console"],
    ["API docs", "/developers/docs"],
  ]],
  ["Company", [
    ["SupercarDash", "https://supercardash.com"],
    ["Use cases", "#use-cases"],
  ]],
  ["Security", [
    ["Model card and oversight", "#model-card"],
    ["Knowledge verification", "#brain"],
  ]],
  ["Legal", [
    ["Privacy policy", "https://supercardash.com/legal/privacy"],
    ["Terms of use", "https://supercardash.com/legal/terms"],
  ]],
  ["Contact", [
    ["Request a pilot", "#pilot"],
    ["Email our team", `mailto:${contactEmail}`],
  ]],
] as const;

export function DeveloperFooter({ year }: { year: number }) {
  const homePrefix = useSelectedLayoutSegment() ? "/developers" : "";

  return (
    <footer className="home-footer">
      <div className="home-container">
        <nav aria-label="Developer footer" className="home-footer-grid">
          {footerLinks.map(([group, links]) => (
            <div key={group}>
              <h2>{group}</h2>
              {links.map(([label, href]) => (
                <a
                  key={label}
                  href={href.startsWith("#") ? homePrefix + href : href}
                  data-pilot={href === "#pilot" ? "" : undefined}
                  data-cta={`footer_${label.toLowerCase().replaceAll(" ", "_")}`}
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="home-footer-bottom">
          <span>© {year} Smartware Labs d/b/a SupercarDash</span>
          <DeveloperAccountLink />
        </div>
      </div>
    </footer>
  );
}
