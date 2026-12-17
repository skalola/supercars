// Isolated property run. Keep fast-check outside the production dependency tree.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { solveDCNetwork } from '../../../modules/mechanic-intelligence/domain/physics/dc-network.ts';
import { unit } from 'mathjs';
const fc = createRequire(resolve(process.env.EVAL_FAST_CHECK_ROOT,'package.json'))('fast-check');
const integer=fc.integer({min:1,max:120});
const cases=fc.sample(fc.tuple(integer,integer,integer,integer,integer,integer),{seed:17523,numRuns:80});
for (const [volts,...r] of cases) {
  const branches=[['p','x'],['x','g'],['p','y'],['y','g'],['x','y']].map(([from,to],i)=>({
    id:'R'+i,source:'synthetic',from,to,ohms:r[i]
  }));
  const result=solveDCNetwork({positive:'p',reference:'g',volts,branches});
  assert(result.ok);
  const {nodes,watts,supplyAmps}=result.driven;
  const milliwatts=unit(watts,'W').toNumber('mW');
  console.log(JSON.stringify({volts,r,x:nodes.x,y:nodes.y,milliwatts,supplyAmps}));
}
