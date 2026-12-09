import type { Metadata } from "next";
import type { ReactNode } from "react";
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
  return <section className="developer-shell"><DeveloperNav />{children}</section>;
}
