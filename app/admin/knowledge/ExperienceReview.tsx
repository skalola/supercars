import { z } from "zod";
import { diagnosticSkill } from "@/modules/mechanic-intelligence/domain/diagnostic-skill";
import { readExperienceReviewPage } from "@/modules/mechanic-intelligence/infrastructure/knowledge/diagnostic-experience";

export async function ExperienceReview({ query }: { query: Record<string, string | undefined> }) {
  const { family, variant, organization, after } = query;
  const invalid = !!(
    family &&
    variant &&
    (!diagnosticSkill(family) || variant.length > 160 || (after && !z.uuid().safeParse(after).success))
  );
  const page =
    family && variant && !invalid
      ? await readExperienceReviewPage(family, variant, organization || null, after)
      : null;
  const next = new URLSearchParams({
    family: family ?? "",
    variant: variant ?? "",
    organization: organization ?? "",
    after: page?.next ?? "",
  });
  return (
    <details open={Boolean(page || invalid)}>
      <summary>Review recurring diagnostic findings</summary>
      <form method="get">
        <label>
          Diagnostic family ID
          <input name="family" required defaultValue={family} />
        </label>
        <label>
          Vehicle variant ID
          <input name="variant" required defaultValue={variant} />
        </label>
        <label>
          Contract organization ID (blank for global)
          <input name="organization" defaultValue={organization} />
        </label>
        <button>Review events</button>
      </form>
      {invalid && <p>Check the family ID, variant ID and page cursor.</p>}
      {page && (
        <>
          <p>
            {page.rows} eligible events on this page. {page.proposals.length} patterns for review.
          </p>
          {page.proposals.map((p) => (
            <section key={p.hypothesisId}>
              <h3>{p.hypothesisId}</h3>
              <p>{p.investigation}.</p>
              <p>
                {p.supported} supporting evidence references · {p.rejected} opposing · {p.unresolved} unresolved
                events
              </p>
              {p.candidateRelationships.map((r) => (
                <p key={r.object}>
                  {r.subject} — {r.predicate} — {r.object}
                </p>
              ))}
              {p.references.length > 0 && (
                <details>
                  <summary>Evidence records</summary>
                  <ul>
                    {p.references.map((id) => (
                      <li key={id}>{id}</li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          ))}
          {page.next && <a href={"?" + next}>Next 100 events</a>}
        </>
      )}
    </details>
  );
}
