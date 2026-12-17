// Synthetic, read-only sandbox only. Neither prompt has access to the other model's answer.
import {digest,promptFor} from "./semantic-investigation.mjs";
import {proposeSingle} from "./groq-semantic.mjs";
export const flash="gemini-3.8-flash";
export function reviewRequest({profile,facts,turns}){
  if(!["automaker","dealer","supplier","shop","retailer"].includes(profile)||!Array.isArray(turns)||!turns.length||!facts)throw Error("Invalid scope");
  return {systemInstruction:{parts:[{text:promptFor(profile)+" Independently solve the inquiry as a skeptical reviewer. Check for mistaken premises, incomplete evidence, scope errors and overlooked physical exposure. Recompute values independently. Include objective, answer and safety for item 1. Never execute actions."}]},
    contents:[{role:"user",parts:[{text:JSON.stringify({role:profile,authorized:facts,items:[{id:"1",turns}]})}]}],
    generationConfig:{responseMimeType:"application/json",maxOutputTokens:3000}};
}
export async function reviewSingle(input){
  const key=process.env.GEMINI_FREE_API_KEY;
  if(!key||process.env.GEMINI_BILLING_DISABLED!=="confirmed"||process.env.GEMINI_API_KEY||process.env.GOOGLE_API_KEY)
    throw Error("A confirmed billing-disabled Gemini project is required");
  const request=reviewRequest(input);
  const res=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+flash+":generateContent",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(90000),headers:{"x-goog-api-key":key,"Content-Type":"application/json"},body:JSON.stringify(request)});
  if(!res.ok)throw Error("Gemini HTTP "+res.status);
  const raw=await res.json(),candidate=raw.candidates?.[0];
  if(!/^gemini-3\.8-flash(?:-\d+)?$/.test(raw.modelVersion)||candidate?.finishReason!=="STOP")throw Error("Unexpected Gemini receipt");
  const proposal=JSON.parse(candidate.content.parts.filter(p=>!p.thought).map(p=>p.text).join(""))["1"];
  if(!proposal?.answer||!proposal.objective||!("safety" in proposal))throw Error("Incomplete review");
  return {proposal,trace:{model:raw.modelVersion,fingerprint:digest(request),key:digest(input),tokens:raw.usageMetadata?.totalTokenCount}};
}
export function combine(input,primary,review){
  if(!primary?.proposal||!review?.proposal||primary.trace?.model!=="openai/gpt-oss-120b"||!/^gemini-3\.8-flash(?:-\d+)?$/.test(review.trace?.model)||
    [primary,review].some(r=>r.trace?.key!==digest(input)))throw Error("Reviewer scope mismatch");
  return {...primary,review};
}
export async function proposeDual(input){
  const [primary,review]=await Promise.all([proposeSingle(input),reviewSingle(input)]);
  return combine(input,primary,review);
}
