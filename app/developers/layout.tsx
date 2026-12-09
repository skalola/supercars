import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DeveloperFooter } from "@/components/developers/DeveloperFooter";
import { DeveloperInteractions } from "@/components/developers/DeveloperInteractions";
import { DeveloperNav } from "@/components/developers/DeveloperNav";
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
      <div className="developer-layout-content">
        <DeveloperNav />
        <div id="developer-content" className="developer-page-content" tabIndex={-1}>
          {children}
        </div>
      </div>
      <DeveloperFooter year={new Date().getFullYear()} />
    </DeveloperInteractions>
  );
}
