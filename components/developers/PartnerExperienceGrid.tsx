import { apiConsoleHref } from "@/lib/developer-console-path";
import Link from "next/link";

const applications = [
  [
    "Parts retailers",
    "Customer inquiry → catalog match → availability",
    "Open retail playground",
    "/developers/assistant",
  ],
  [
    "Parts manufacturers",
    "Supplier catalog → application evidence → fitment",
    "Evaluate a catalog",
    apiConsoleHref("catalog"),
  ],
  [
    "Service networks",
    "Measurements → diagnostic check → conditional repair",
    "Try a shop case",
    "/developers#ecosystem",
  ],
  [
    "Software platforms",
    "Server request → structured result → embedded experience",
    "Explore embedding",
    `${apiConsoleHref("tools")}#parts-enquiries`,
  ],
  [
    "Vehicle manufacturers",
    "Ownership record → maintenance context → aftersales",
    "Explore a manufacturer pilot",
    "/developers/pilots",
  ],
];

export function PartnerExperienceGrid() {
  return (
    <div className="show-apps">
      {applications.map(([title, flow, cta, href]) => (
        <div key={title}>
          <h3>{title}</h3>
          <p>{flow}</p>
          <Link href={href}>{cta} →</Link>
        </div>
      ))}
    </div>
  );
}
