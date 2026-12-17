import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DeveloperInteractions } from "@/components/developers/DeveloperInteractions";
import { DeveloperNav } from "@/components/developers/DeveloperNav";
import { SiteFooter } from "@/components/site/SiteFooter";
import { developerOrigin } from "./homepage-config";
import "./portal.css";
import "./homepage.css";
import "./commerce.css";

const title = "Automotive Commerce Intelligence API | SupercarDash Developers";
const description = "Vehicle configuration, maintenance, repair and parts intelligence for factory and modified vehicles. Explore scoped APIs and illustrative workflows.";
const image = { url: `${developerOrigin}/images/developer-platform-og.png`, width: 1200, height: 630, alt: "SupercarDash Developers. Intelligence for factory and modified vehicles." };

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  applicationName: "SupercarDash Developers",
  keywords: ["automotive intelligence", "VIN API", "parts fitment API", "automotive parts catalog"],
  openGraph: { title, description, type: "website", siteName: "SupercarDash Developers", url: developerOrigin, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return (
    <DeveloperInteractions>
      <div className="agent-frame agent-frame-developer">
        <DeveloperNav />
        <div id="developer-content" className="developer-page-content agent-frame-content" tabIndex={-1}>
          {process.env.SCD_READ_ONLY_PREVIEW === "1" && (
            <p className="developer-warning" role="status">Read-only preview. Sign-in, API requests and account changes are disabled.
              {" "}<a href="/developers/playground/fitment">Try the sample fitment check</a>
            </p>
          )}
          {process.env.SCD_INTERACTIVE_PILOT === "1" && (
            <p className="developer-warning" role="status">Pilot sandbox. Use sample data only. Live payments and external delivery are disabled.</p>
          )}
          {children}
          <SiteFooter year={new Date().getFullYear()} developer />
        </div>
      </div>
    </DeveloperInteractions>
  );
}
