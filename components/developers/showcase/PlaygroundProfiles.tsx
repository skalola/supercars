import { apiConsoleHref } from "@/lib/developer-console-path";
import Link from "next/link";

export function PlaygroundProfiles() {
  return (
    <details className="playground-profiles">
      <summary>Other agent profiles</summary>
      <nav aria-label="Agent profiles">
        <Link href="/mechanic">Consumer mechanic</Link>
        <Link href={apiConsoleHref("catalog")}>Parts catalog setup</Link>
        <Link href="/developers#ecosystem">Service demonstration</Link>
        <Link href="/developers/pilots">Vehicle manufacturer pilot evaluation</Link>
      </nav>
    </details>
  );
}
