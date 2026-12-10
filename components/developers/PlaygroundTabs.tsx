import Link from "next/link";
import { apiConsoleHref, apiConsoleTabs, type ApiConsoleTab } from "@/lib/developer-console-path";

const tabs = [
  { id: "pilot", label: "Guided pilot", href: "/developers/playground?mode=pilot" },
  { id: "api", label: "API console", href: "/developers/playground?mode=api" },
  { id: "documents", label: "Documents", href: "/developers/playground?mode=documents" },
] as const;

export function PlaygroundTabs({ active, partner, consoleTab }: { active: (typeof tabs)[number]["id"]; partner?: string; consoleTab?: ApiConsoleTab }) {
  return <nav className="pilot-mode" data-api-console={active === "api" || undefined} aria-label="Playground mode">
    {tabs.map(({ id, label, href }) => <Link key={id}
      href={partner && (id === "pilot" || id === "api") ? `${href}&${new URLSearchParams({ partner })}` : href}
      aria-current={id === active && !consoleTab ? "page" : undefined}>{label}</Link>)}
    {active === "api" && apiConsoleTabs.map(({ id, label }) => <Link key={id} href={apiConsoleHref(id)}
      aria-current={id === consoleTab ? "page" : undefined}>{label}</Link>)}
  </nav>;
}
