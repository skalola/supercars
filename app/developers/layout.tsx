import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DeveloperNav } from "@/components/developers/DeveloperNav";
import { developerOrigin } from "./homepage-config";
import "./portal.css";
import "./showcase.css";
import "./editorial.css";
import "./homepage.css";

const title = "VIN, parts fitment and automotive intelligence API | SupercarDash Developers";
const description = "Resolve vehicles, check parts fitment and turn evidence into draft quotes and carts with the SupercarDash developer platform.";
const image = { url: `${developerOrigin}/images/developer-platform-og.png`, width: 1200, height: 630, alt: "SupercarDash Developers. Verified parts fitment from VIN to cart." };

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
