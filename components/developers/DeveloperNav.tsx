import Link from "next/link";

const links = [
  ["Overview", "/developers"],
  ["Documentation", "/developers/docs"],
  ["Playground", "/developers/playground"],
  ["Evaluation", "/developers/evaluate"],
  ["Pilots", "/developers/pilots"],
  ["Integrations", "/developers/integrations"],
  ["Console", "/developers/console"],
] as const;

export function DeveloperNav() {
  return (
    <nav className="developer-nav" aria-label="Developer platform">
      <Link className="developer-wordmark" href="/developers">SupercarDash <span>Developers</span></Link>
      <div>{links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</div>
    </nav>
  );
}
