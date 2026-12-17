// Read-only. The connector supplies an already scoped snapshot and role.
// Only explicit business fields may cross into model context.
import { z } from "zod";
import { bignumber } from "mathjs";
import { fleetHealth } from "./workspaces.mjs";

const name = z.string().trim().min(1).max(96).regex(/^[^\p{Cc}\p{Cf}]+$/u);
const miles = z.int().nonnegative();
const tiers = ["red","orange","green"];
const vehicle = z.object({
  unit:name, model:name, location:name, mileage:miles, service_at_miles:miles, service:name
});
const visit = z.object({unit:name, date:z.iso.date(), mileage:miles, service:name});
const request = z.strictObject({
  units:z.array(name).min(1).max(100).optional(),
  model:name.optional(), location:name.optional(), service:name.optional(), hasHistory:z.boolean().optional(),
  addMiles:miles.optional(), atMiles:miles.optional(), tier:z.enum(tiers).optional(),
  metric:z.enum(["mileage","remaining","overdue","service_at_miles"]).default("mileage"),
  groupBy:z.enum(["model","location","service","tier"]).optional()
});
export const fleetQueryGuide = "Fleet query JSON: all fields optional. units (list of exact IDs), model/location/service (whole words), hasHistory (manufacturer only), addMiles (each match) or atMiles (one unit), tier (red/orange/green after projection), metric (mileage/remaining/overdue/service_at_miles), groupBy (model/location/service/tier). Returns rows and counts, sum, mean, min, max, range.";

const held = reason=>({status:"HELD",reason});
const words = s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const match = (s,q)=>q===undefined || (!!words(q) && (" "+words(s)+" ").includes(" "+words(q)+" "));
function checked(value,exact) {
  if (!Number.isSafeInteger(value) || BigInt(value)!==exact) throw new RangeError("Unverified mileage");
  return value;
}
function summarize(rows,metric) {
  const counts={red:0,orange:0,green:0};
  const values=rows.map(row=>{counts[row.tier]++; return row[metric];});
  const count=values.length;
  if (!count) return {metric,count,counts};
  const exact=values.reduce((a,v)=>a+BigInt(v),0n);
  const sum=checked(values.reduce((a,v)=>a+v,0),exact);
  const min=Math.min(...values),max=Math.max(...values);
  const range=checked(max-min,BigInt(max)-BigInt(min));
  // Verify decimal half-up rounding with an independent integer computation.
  const magnitude=exact<0n?-exact:exact;
  const scale=BigInt(count);
  const rounded=(200n*magnitude+scale)/(2n*scale);
  const mean=bignumber(sum).div(count).toFixed(2,4);
  if (BigInt(mean.replace(".","")) !== (exact<0n?-rounded:rounded)) throw new RangeError("Unverified mean");
  return {metric,count,counts,sum,min,max,range,mean};
}

function resolve(rows,records,dealer,query) {
  if(typeof dealer!=="boolean") return held("Authenticated fleet role required.");
  const parsed=request.safeParse(query);
  if(!parsed.success) return held("Unsupported fleet operation or invalid operand.");
  const q=parsed.data;
  if(dealer && q.hasHistory!==undefined) return held("Imported history unavailable to dealer.");
  if(q.atMiles!==undefined && q.addMiles!==undefined) return held("Specify only one odometer scenario.");
  const snapshot=z.array(vehicle).min(1).max(100).safeParse(rows);
  if(!snapshot.success) return held("Valid nonempty scoped fleet of up to 100 rows required.");
  const units=new Set(snapshot.data.map(row=>row.unit));
  if(units.size!==rows.length) return held("Conflicting unit identities.");
  if(q.units?.some(id=>!units.has(id))) return held("Unit absent from authorized snapshot.");
  const visits=new Map();
  if(!dealer) {
    if(!Array.isArray(records) || records.length>500) return held("Bounded service history required.");
    for(const event of records) {
      if(event?.imported!==true || !units.has(event.unit)) continue;
      const entry=visit.safeParse(event);
      if(!entry.success) return held("Invalid imported service evidence.");
      const list=visits.get(event.unit)??[];
      list.push(entry.data);
      visits.set(event.unit,list);
    }
    for(const list of visits.values()) list.sort((a,b)=>b.date.localeCompare(a.date));
  }
  const selected=snapshot.data.filter(r=>(!q.units||q.units.includes(r.unit))
    && match(r.model,q.model) && match(r.location,q.location) && match(r.service,q.service)
    && (q.hasHistory===undefined||visits.has(r.unit)===q.hasHistory));
  if(q.atMiles!==undefined && selected.length!==1) return held("An absolute odometer requires exactly one unit.");
  const projected=q.addMiles!==undefined || q.atMiles!==undefined;
  const result=[];
  for(const original of selected) {
    const history=visits.get(original.unit)??[];
    const mileage=q.atMiles??checked(original.mileage+(q.addMiles??0),BigInt(original.mileage)+BigInt(q.addMiles??0));
    if(history.some(event=>event.mileage>mileage)) return held("Odometer conflicts with imported service mileage.");
    const row=fleetHealth({...original,mileage});
    const r=checked(row.remaining,BigInt(row.service_at_miles)-BigInt(mileage));
    if(row.tier!==(r<=0?"red":r<=1000?"orange":"green")) return held("Timing classification inconsistent.");
    if(q.tier && row.tier!==q.tier) continue;
    result.push({...row,overdue:Math.max(0,-r),...(projected?{recordedMileage:original.mileage}:{}),...(dealer?{}:{history})});
  }
  const output={status:"VERIFIED",rows:result,metrics:summarize(result,q.metric)};
  if(projected) output.projection=q.atMiles!==undefined?{atMiles:q.atMiles}:{addMiles:q.addMiles};
  if(q.groupBy) {
    const groupKey=r=>q.groupBy==="model"?r.model.replace(/^\d{4} /,""):r[q.groupBy];
    output.groups=[...new Set(result.map(groupKey))].map(key=>({
      field:q.groupBy,key,...summarize(result.filter(r=>groupKey(r)===key),q.metric)
    }));
  }
  return output;
}

export function fleetQuery(rows,records,dealer,query) {
  try { return resolve(rows,records,dealer,query); }
  catch(error) {
    if(error instanceof RangeError) return held("Cannot verify arithmetic within safe integer limits.");
    throw error;
  }
}
export function fleetFacts(rows,records,dealer) {
  const report=fleetQuery(rows,records,dealer,{});
  if(report.status!=="VERIFIED") return JSON.stringify(report);
  const facts={
    scope:dealer?"dealer inventory; no service history access":"manufacturer fleet; imported history only, newest first",
    rules:"Miles. remaining = service_at_miles minus mileage. Negative means overdue by its magnitude. Red due at zero or below, orange 1–1000, green above. Projections assume no intervening service. Score and color concern timing only. No proof of diagnosis, completed work, current installed parts, roadworthiness or release. Missing history cannot rule out work.",
    metrics:report.metrics,vehicles:report.rows
  };
  const result=JSON.stringify(facts);
  return result.length<=8000?result:JSON.stringify(held("Narrow the authorized record selection."));
}
