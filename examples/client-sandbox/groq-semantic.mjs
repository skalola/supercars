// Evaluation server only. Never forward credentials or provider payloads to clients.
import {digest,promptFor} from "./semantic-investigation.mjs";
const model="openai/gpt-oss-120b";
export function modelRequest(profile,facts,items){
  if(!["automaker","dealer","supplier","retailer","shop"].includes(profile)||!items.length||items.length>10)throw Error("Scope");
  return {model,temperature:0,reasoning_effort:"medium",include_reasoning:false,response_format:{type:"json_object"},max_completion_tokens:items.length===1?1800:5200,
    messages:[{role:"system",content:promptFor(profile)+" Return the JSON object directly. Keep each answer under 65 words. Include every item id exactly once."},
    {role:"user",content:JSON.stringify({role:profile,authorized:facts,items:items.map(({i,turns})=>({id:String(i),turns}))})}]};
}
export async function requestFree(request){
  if (!process.env.GROQ_FREE_API_KEY||process.env.GROQ_API_KEY||request.model!==model)throw Error("Free sandbox credentials required");
  return fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+process.env.GROQ_FREE_API_KEY,"Content-Type":"application/json"},body:JSON.stringify(request),signal:AbortSignal.timeout(120000)});
}
export async function proposeSingle(input){
  const request=modelRequest(input.profile,input.facts,[{i:1,turns:input.turns}]);
  const response=await requestFree(request);
  if(!response.ok)throw Error("Model unavailable");
  const raw=await response.json();
  if(raw.model!==model||raw.choices?.[0]?.finish_reason!=="stop")throw Error("Incomplete generation");
  return {proposal:JSON.parse(raw.choices[0].message.content)["1"],trace:{model,fingerprint:digest(request),key:digest(input),tokens:raw.usage?.total_tokens}};
}
