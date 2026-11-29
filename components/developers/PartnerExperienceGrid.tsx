import Link from "next/link";
import { PARTNER_EXPERIENCES } from "@/modules/enterprise/domain/partner-experiences";

export function PartnerExperienceGrid() {
  return (
    <div className="developer-card-grid">
      {PARTNER_EXPERIENCES.map((experience) => (
        <article className="developer-card" key={experience.slug}>
          <p className="developer-kicker">{experience.name}</p>
          <h3>{experience.outcome}</h3>
          <ul>{experience.products.map((product) => <li key={product}>{product}</li>)}</ul>
          <p className="developer-muted">Benchmark: {experience.benchmark}</p>
          <Link href={`/developers/playground?partner=${experience.slug}`}>Test this experience →</Link>
          <Link href="/developers/pilots">Model a pilot →</Link>
        </article>
      ))}
    </div>
  );
}
