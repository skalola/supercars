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
    "/developers/data",
  ],
  [
    "Service networks",
    "Measurements → diagnostic check → conditional repair",
    "Try a shop case",
    "/developers/workflows?workflow=service-shop&preview=diagnosis",
  ],
  [
    "Software platforms",
    "Server request → structured result → embedded experience",
    "Explore embedding",
    "/developers/api#parts-enquiries",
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
