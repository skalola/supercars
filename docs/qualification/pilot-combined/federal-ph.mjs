// Isolated derived lookup. Authorization and active revision come from the existing store.
import {verifyBrakeFluidStandard} from '../../../modules/mechanic-intelligence/infrastructure/knowledge/brake-fluid-standard.ts';
import {createHash} from 'node:crypto';

export function bindPH(document,store) {
  verifyBrakeFluidStandard(document);
  const digest = data => createHash('sha256').update(data).digest('hex');
  const hash=digest(document);
  const lines=[...document.toString('utf8').matchAll(/<P>([\s\S]*?)<\/P>/g)]
    .map(m=>m[1]).filter(p=>p.trimStart().startsWith('S5.1.4\u2003'));
  if(lines.length!==1)throw Error('Unbound section');
  const text=lines[0].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
  const match=/^S5\.1\.4 pH value\. When brake fluid, except DOT 5 SBBF, is tested according to S6\.4, the pH value shall not be less than ([\d.]+) nor more than ([\d.]+)\.$/.exec(text);
  if(!match||Number(match[1])!==7||Number(match[2])!==11.5)throw Error('PDF witness mismatch');
  return async function lookup(request,grant){
    if(!['DOT 3','DOT 4'].includes(request.grade)||request.method!=='S6.4'||
       request.scope!=='LAB_GRADE_STANDARD'||request.revision!=='2025-10-01')return null;
    const active=await store.read({grade:request.grade,metric:'KINEMATIC_VISCOSITY_MAX'},grant);
    if(active?.source?.documentSha256!==hash||active.source.revision!==request.revision)return null;
    return {grade:request.grade,scope:request.scope,metric:'pH',minimum:+match[1],maximum:+match[2],
      limits:'INCLUSIVE',clause:'S5.1.4',method:request.method,source:active.source,evidenceSha256:digest(lines[0])};
  };
}
