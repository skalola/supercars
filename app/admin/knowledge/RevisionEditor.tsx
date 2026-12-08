import { updateStudio } from "./actions";
import { relations } from "@/modules/mechanic-intelligence/infrastructure/knowledge/contracts";
import type { loadStudio } from "@/modules/mechanic-intelligence/infrastructure/knowledge/studio";

type Row = Awaited<ReturnType<typeof loadStudio>>["rows"][number];
export function RevisionEditor({ row }: { row: Row }) {
  return (
    <section id="correction">
      <h3>Correct assertion</h3>
      <p>
        {row.source.name} · revision {row.revision}
      </p>
      <form action={updateStudio}>
        <input type="hidden" name="id" value={row.id} />
        {(["subject", "object", "scope", "locator"] as const).map((key) => (
          <label key={key}>
            {key}
            <input name={key} required defaultValue={row[key]} />
          </label>
        ))}
        <label>
          Relationship
          <select name="predicate" defaultValue={row.predicate}>
            {Object.keys(relations).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Polarity
          <select name="affirmed" defaultValue={String(row.affirmed)}>
            <option value="true">Supports</option>
            <option value="false">Contradicts</option>
          </select>
        </label>
        <label>
          Statement
          <textarea name="statement" required defaultValue={row.statement} />
        </label>
        <label>
          Conditions, one per line
          <textarea name="conditions" defaultValue={row.conditions.join("\n")} />
        </label>
        <label>
          Competencies, one ID per line
          <textarea name="competencies" defaultValue={row.competencies.join("\n")} />
        </label>
        <label>
          Allowed uses, one grant per line
          <textarea name="uses" defaultValue={row.uses.join("\n")} required />
        </label>
        <button name="action" value="correct">
          Stage corrected revision
        </button>
      </form>
    </section>
  );
}
