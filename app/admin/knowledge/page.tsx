import { ExperienceReview } from "./ExperienceReview";
import { SelectQueue } from "./SelectQueue";
import { RevisionEditor } from "./RevisionEditor";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";

import { grants, relations } from "@/modules/mechanic-intelligence/infrastructure/knowledge/contracts";
import { loadStudio } from "@/modules/mechanic-intelligence/infrastructure/knowledge/studio";
import { updateStudio } from "./actions";
import styles from "./studio.module.css";

const statuses = ["PENDING", "APPROVED", "PUBLISHED", "REJECTED", "SUPERSEDED"];
export default async function KnowledgeStudio({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireAdmin();
  if (process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1")
    return (
      <main className={styles.studio}>
        <h2>Knowledge Studio</h2>
        <p>The knowledge graph is disabled in this environment.</p>
      </main>
    );
  const query = await searchParams;
  const status = statuses.includes(query.status ?? "") ? query.status! : "PENDING";
  const page = Math.min(100000, Math.max(0, Number.parseInt(query.page ?? "0", 10) || 0));
  const { sources, rows, matrix, reports } = await loadStudio(status, page, query.source, query.concept);
  const editing = rows.find((row) => row.id === query.edit);
  const selectedArea = matrix.find((row) => row.label === query.area);
  const sourcePicker = (
    <label>
      Source revision
      <select name="source" required>
        <option value="">Select a source</option>
        {sources.map((s) => (
          <option value={s.id} key={s.id}>
            {s.code} · {s.revision}
          </option>
        ))}
      </select>
    </label>
  );
  const payload = (description: string) => (
    <label>
      {description}
      <textarea name="payload" required rows={5} />
    </label>
  );
  const action = (value: string, label: string) => (
    <button name="action" value={value}>
      {label}
    </button>
  );
  return (
    <main className={styles.studio}>
      <h2>Knowledge Studio</h2>
      {query.notice && <p role="status">{query.notice}</p>}
      {editing && <RevisionEditor row={editing} />}
      <section>
        <h3>Review queue</h3>
        <nav className={styles.tools} aria-label="Review status">
          {statuses.map((s) => (
            <Link key={s} href={"?status=" + s} aria-current={status === s ? "page" : undefined}>
              {s.toLowerCase()}
            </Link>
          ))}
        </nav>
        <form method="get" className={styles.tools}>
          <input type="hidden" name="status" value={status} />
          <label>
            Filter by source
            <select name="source" defaultValue={query.source ?? ""}>
              <option value="">All sources</option>
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code}
                </option>
              ))}
            </select>
          </label>
          <label>
            Competency or family ID
            <input name="concept" defaultValue={query.concept} />
          </label>
          <button>Filter</button>
        </form>
        <form action={updateStudio}>
          {rows.length > 0 && <SelectQueue />}
          {rows.slice(0, 50).map((row) => (
            <article key={row.id} className={styles.row}>
              <label>
                <input type="checkbox" name="id" value={row.id} />
                <strong>{row.statement}</strong>
              </label>
              <code>
                {row.subject} → {row.affirmed ? "" : "NEGATED "}
                {row.predicate} → {row.object}
              </code>
              <small>
                {row.source.name} · {row.locator} · revision {row.revision} · {row.scope} ·{" "}
                {row.source.organizationId ?? "Global"} · {row.uses.join(", ")}
              </small>
              {row.opposing > 0 && <strong>Opposing evidence in {row.opposing} other record(s)</strong>}
              {row.matching > 0 && <small>{row.matching} other record(s) describe this relationship</small>}
              {row.conditions.length > 0 && <p>{row.conditions.join(" · ")}</p>}
              {["PENDING", "PUBLISHED", "REJECTED"].includes(status) && (
                <Link
                  href={`?status=${status}&page=${page}&source=${encodeURIComponent(query.source ?? "")}&concept=${encodeURIComponent(query.concept ?? "")}&edit=${row.id}#correction`}
                >
                  Correct assertion
                </Link>
              )}
              <details>
                <summary>Provenance and correction fields</summary>
                <p>Source permission reference: {row.source.rightsReference}</p>
                <p>
                  Author {row.author} · Reviewer {row.reviewer ?? "pending"} · {row.reviewNote}
                </p>
                <code>{row.id}</code>
                <code>
                  {JSON.stringify({
                    subject: row.subject,
                    object: row.object,
                    predicate: row.predicate,
                    affirmed: row.affirmed,
                    scope: row.scope,
                    conditions: row.conditions,
                    uses: row.uses,
                    competencies: row.competencies,
                    locator: row.locator,
                    statement: row.statement,
                  })}
                </code>
              </details>
            </article>
          ))}
          {!rows.length && <p>No assertions in this queue.</p>}
          {rows.length > 0 && ["PENDING", "APPROVED"].includes(status) && (
            <>
              <label>
                Review reason
                <input name="note" required maxLength={640} />
              </label>
              <div className={styles.tools}>
                {status === "PENDING" ? (
                  <>
                    {action("APPROVE", "Approve selected")}
                    {action("REJECT", "Reject selected")}
                  </>
                ) : (
                  action("PUBLISH", "Publish selected")
                )}
              </div>
            </>
          )}
        </form>
        <nav className={styles.tools} aria-label="Queue pages">
          {page > 0 && (
            <Link
              href={`?status=${status}&page=${page - 1}&source=${encodeURIComponent(query.source ?? "")}&concept=${encodeURIComponent(query.concept ?? "")}`}
            >
              Previous 50
            </Link>
          )}
          {rows.length > 50 && (
            <Link
              href={`?status=${status}&page=${page + 1}&source=${encodeURIComponent(query.source ?? "")}&concept=${encodeURIComponent(query.concept ?? "")}`}
            >
              Next 50
            </Link>
          )}
        </nav>
      </section>
      <details open={!!selectedArea}>
        <summary>Knowledge coverage</summary>
        <div className={styles.scroll}>
          <table>
            <thead>
              <tr>
                {[
                  "Area",
                  "Mapped concepts",
                  "Represented",
                  "Internal use",
                  "Reviewed",
                  "Published B2C",
                  "Published B2B",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row) => (
                <tr key={row.label}>
                  <th>
                    <Link href={"?area=" + encodeURIComponent(row.label)}>{row.label}</Link>
                  </th>
                  {[row.total, row.represented, row.authorized, row.reviewed, row.consumer, row.enterprise].map(
                    (v, i) => (
                      <td key={i}>{v}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {selectedArea && (
          <ul>
            {selectedArea.details.map((r) => (
              <li key={r.id}>
                <Link href={"?concept=" + encodeURIComponent(r.id)}>{r.id}</Link> ·{" "}
                {r.consumer || r.enterprise
                  ? "Published"
                  : r.reviewed
                    ? "Reviewed"
                    : r.authorized
                      ? "Authorized for internal review"
                      : r.represented
                        ? "Mapped"
                        : "Unmapped"}
              </li>
            ))}
          </ul>
        )}
      </details>
      <details>
        <summary>Register a source</summary>
        <form action={updateStudio}>
          {[
            ["code", "Source code"],
            ["name", "Source name"],
            ["revision", "Edition or revision"],
            ["url", "Source URL"],
            ["license", "License"],
            ["rightsReference", "License or contract reference"],
            ["tenant", "Organization ID (optional)"],
          ].map(([key, label]) => (
            <label key={key}>
              {label}
              <input name={key} required={key !== "tenant"} />
            </label>
          ))}
          <fieldset>
            <legend>Documented permissions</legend>
            <div className={styles.tools}>
              {grants.map((g) => (
                <label key={g}>
                  <input type="checkbox" name="use" value={g} />
                  {g}
                </label>
              ))}
            </div>
          </fieldset>
          {action("register", "Register source")}
        </form>
        <form action={updateStudio}>
          {sourcePicker}
          {action("revoke", "Withdraw graph source")}
        </form>
      </details>
      <details>
        <summary>Stage assertions or correct a revision</summary>
        <p>
          Use canonical IDs and one of {Object.keys(relations).join(", ")}. Copy the correction fields from a queue
          entry for the input format.
        </p>
        <form action={updateStudio}>
          {sourcePicker}
          {payload("Array of 1–250 assertions")}
          {action("stage", "Stage batch")}
        </form>
        <form action={updateStudio}>
          <label>
            Assertion ID
            <input name="id" required />
          </label>
          {payload("Corrected assertion")}
          {action("revise", "Create revision")}
        </form>
      </details>
      <details>
        <summary>Extract from a permitted passage</summary>
        <form action={updateStudio}>
          {sourcePicker}
          {payload("Excerpt JSON with key, locator, statement, condition and limitation")}
          {action("excerpt", "Store excerpt")}
        </form>
        <form action={updateStudio}>
          {sourcePicker}
          <label>
            Stored excerpt key
            <input name="key" required />
          </label>
          {action("extract", "Propose relationships")}
        </form>
        <form action={updateStudio}>
          {sourcePicker}
          <label>
            Excerpt key
            <input name="key" required />
          </label>
          {payload("AI proposal JSON with a claims array of subject, predicate, object and exact quote")}
          {action("import-ai", "Import proposals")}
        </form>
      </details>
      <ExperienceReview query={query} />
      <details>
        <summary>Diagnostic experience</summary>
        <form action={updateStudio}>
          {sourcePicker}
          <label>Contract organization ID (blank for global)<input name="tenant" /></label>
          {payload("Consented diagnostic event JSON with catalog IDs and expiry")}
          {action("episode", "Record event")}
        </form>
        <form action={updateStudio}>
          <label>Event ID<input name="id" required /></label>
          <label>Independent evidence reference (UUID)<input name="evidence" required /></label>
          {action("review-episode", "Verify finding")}
        </form>
        <form action={updateStudio}>
          {sourcePicker}
          <label>Withdrawn consent reference (UUID)<input name="consent" required /></label>
          {action("withdraw-episode", "Delete linked events")}
        </form>
        <form action={updateStudio}>{action("expire-episodes", "Purge expired events")}</form>
      </details>
      <details>
        <summary>Reported outcomes and verification</summary>
        <form action={updateStudio}>
          {sourcePicker}
          <label>
            Contract organization ID (blank for global)
            <input name="tenant" />
          </label>
          {payload("Outcome JSON with opaque UUID externalKey, kind, subject and object")}
          {action("report", "Record outcome")}
        </form>
        <form action={updateStudio}>
          <label>
            Verified report ID
            <input name="id" required />
          </label>
          {payload("Assertion based on the verified outcome")}
          {action("learn", "Stage for review")}
        </form>
        <form action={updateStudio}>
          {sourcePicker}
          <label>
            Continue after outcome ID (optional)
            <input name="after" />
          </label>
          {action("sync-outcomes", "Import up to 100 partner outcomes")}
        </form>
        {reports.map((r) => (
          <form action={updateStudio} key={r.id}>
            <input type="hidden" name="id" value={r.id} />
            <p>
              {r.kind} · {r.subject} → {r.object} · reference {r.externalKey}
            </p>
            {action("verify", "Verify outcome")}
          </form>
        ))}
      </details>
    </main>
  );
}
