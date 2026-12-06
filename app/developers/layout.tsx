import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DeveloperNav } from "@/components/developers/DeveloperNav";
import "./portal.css";
import "./showcase.css";
import "./editorial.css";

export const metadata: Metadata = {
  title: "Automotive Intelligence Developer Platform",
  description: "Test evidence-backed vehicle and parts intelligence from SupercarDash.",
};

export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return <section className="developer-shell"><DeveloperNav />{children}</section>;
}
