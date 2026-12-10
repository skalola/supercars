import Link from "next/link";

const tabs = [
  { id: "pilot", label: "Guided pilot", href: "/developers/playground?mode=pilot" },
  { id: "api", label: "API console", href: "/developers/playground?mode=api" },
  { id: "documents", label: "Documents", href: "/developers/playground?mode=documents" },
  { id: "sandbox", label: "Sandbox", href: "/developers/assistant" },
] as const;

export function PlaygroundTabs({ active, partner }: { active: (typeof tabs)[number]["id"]; partner?: string }) {
  return <nav className="pilot-mode" aria-label="Playground mode">
    {tabs.map(({ id, label, href }) => <Link key={id}
      href={partner && (id === "pilot" || id === "api") ? `${href}&${new URLSearchParams({ partner })}` : href}
      aria-current={id === active ? "page" : undefined}>{label}</Link>)}
  </nav>;
}
