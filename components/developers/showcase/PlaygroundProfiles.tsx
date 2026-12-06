import Link from "next/link";

export function PlaygroundProfiles() {
  return (
    <details className="playground-profiles">
      <summary>Other agent profiles</summary>
      <nav aria-label="Agent profiles">
        <Link href="/mechanic">Consumer mechanic</Link>
        <Link href="/developers/workflows">Parts manufacturer sandbox</Link>
        <Link href="/developers/workflows?workflow=service-shop">Service shop sandbox</Link>
        <Link href="/developers/pilots">Vehicle manufacturer pilot evaluation</Link>
      </nav>
    </details>
  );
}
