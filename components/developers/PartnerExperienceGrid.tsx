import Link from "next/link";
import { PARTNER_EXPERIENCES } from "@/modules/enterprise/domain/partner-experiences";

export function PartnerExperienceGrid() {
  return (
    <div className="developer-card-grid developer-workflow-grid">
      {PARTNER_EXPERIENCES.map((experience) => (
        <article className="developer-card" key={experience.slug}>
          <h3>{experience.name}</h3>
          <p className="developer-muted">{experience.outcome}</p>
          <Link className="developer-workflow-cta" href={`/developers/playground?partner=${experience.slug}`} aria-label={`Try API for ${experience.name}`}>Try API <span aria-hidden="true">→</span></Link>
        </article>
      ))}
    </div>
  );
}
