import { createHash } from "node:crypto";
import { value } from "./demo-sqlite.mjs";

// The host chooses a fixed operation and builds the payload from its own records.
// No user-supplied SQL, free-form message body or model-authored write parameters.
const actions = {
  automaker: {label:"service reminder", type:"REMINDER_QUEUED", request:/\b(?:service|maintenance|owner) (?:notification|reminder)\b/i},
  dealer: {label:"inspection work order", type:"WORK_ORDER_OPENED", request:/\b(?:reconditioning|inspection|service) work order\b/i},
  supplier: {label:"application review", type:"REVIEW_QUEUED", request:/\b(?:application|fitment|catalog) review\b/i},
  shop: {label:"job checklist", type:"CHECKLIST_CREATED", request:/\b(?:job|parts|repair) checklist\b/i},
};
export function actionTarget(profile,question) {
  const op=actions[profile];
  if (!op?.request.test(question) || !/\b(create|prepare|open|queue|submit|draft|send|make|start)\b/i.test(question)) return;
  const targets=question.match(/\b(?:DM-\d+|[a-z0-9-]+-(?:kit|service))\b/gi)??[];
  if (targets.length!==1 || /\b(?:not|never|cancel|all|except|without|skip|every|don't|instead)\b/i.test(question)) return null;
  return /^(automaker|dealer)$/.test(profile)?targets[0].toUpperCase():targets[0].toLowerCase();
}
function selection(profile,target) {
  const id=value(target);
  if(profile==="dealer"||profile==="automaker")
    return `SELECT unit, model, mileage, service, service_at_miles FROM demo_fleet WHERE unit=${id}`+
      (profile==="automaker"?" AND service_at_miles-mileage<=1000":"");
  if(profile==="supplier") return `SELECT a.id,a.part_id,a.position,a.configuration_revision,a.source_id,a.source_revision,a.decision,a.requirements
    FROM part_application a JOIN fitment_source s ON s.id=a.source_id AND s.revision=a.source_revision
    WHERE a.part_id=${id} AND a.kind='FITMENT' AND s.status='PUBLISHED'`;
  if(profile==="shop") return `SELECT j.id,j.definition,c.evidence FROM shop_job j JOIN shop_confirmation c ON c.job_id=j.id
    WHERE j.id=${id} AND json_extract(c.evidence,'$.status')='CONFIRMED'
    AND json_extract(j.definition,'$.status')='PUBLISHED'
    AND json_extract(c.evidence,'$.jobRevision')=json_extract(j.definition,'$.revision')`;
  throw Error("Unsupported role");
}

export function clientQueue(query,allowed) {
  return async ({profile,target,expected})=>{
    if (!allowed.includes(profile) || typeof target!=="string" || !/^[a-z0-9-]{1,64}$/i.test(target)) return;
    const op=actions[profile], sql=selection(profile,target);
    const rows=await query(sql);
    if(rows.length!==1) return;
    const row=rows[0];
    const payload=JSON.stringify({type:op.type,profile,target,row});
    const receipt=createHash("sha256").update(payload).digest("hex");
    const detail=row.unit ? `${row.model} · ${row.service} at ${row.service_at_miles} miles` :
      row.definition ? JSON.parse(row.definition).requirements.map(r=>`${r.quantity.value} ${r.quantity.unit} ${r.itemId}`).join(", ") :
      `${row.position} · application ${row.id} · source ${row.source_id} revision ${row.source_revision} · ${row.decision}`;
    const preview={label:op.label,target,detail,receipt};
    if(expected===undefined) return preview;
    if(expected!==receipt) return;
    // Recheck every snapshot field atomically, even if records changed after preview.
    const fields=Object.keys(row).map(k=>`${k} IS ${typeof row[k]==="number"?row[k]:value(row[k])}`).join(" AND ");
    const [saved]=await query(`BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS client_action (receipt TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK(json_valid(payload))) STRICT;
      INSERT OR IGNORE INTO client_action SELECT ${value(receipt)},${value(payload)} WHERE
        (SELECT COUNT(*) FROM (${sql}))=1 AND EXISTS(SELECT 1 FROM (${sql}) WHERE ${fields});
      SELECT receipt, payload FROM client_action WHERE receipt=${value(receipt)}
        AND EXISTS(SELECT 1 FROM (${sql}) WHERE ${fields});
      COMMIT;`);
    if(saved?.payload===payload) return {...preview,status:op.type};
  };
}
