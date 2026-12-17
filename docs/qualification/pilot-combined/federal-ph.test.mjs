import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PrismaClient} from '@prisma/client';
import {createDisposableBrakeFluidStore} from '../../../modules/mechanic-intelligence/infrastructure/knowledge/brake-fluid-standard.ts';
import {getE2eEnvironment} from '../../../tests/e2e/environment.ts';
import {bindPH} from './federal-ph.mjs';

test('conditional lab reference follows source grant, revision and withdrawal',async()=>{
 const document=readFileSync(process.env.E2E_BRAKE_FLUID_GOVINFO_XML);
 const db=new PrismaClient({datasources:{db:{url:getE2eEnvironment().databaseUrl}}});
 const store=createDisposableBrakeFluidStore(db);
 const tenant={tenantId:randomUUID(),use:'TENANT_AUTHORIZED'};
 const q={grade:'DOT 3',scope:'LAB_GRADE_STANDARD',method:'S6.4',revision:'2025-10-01'};
 try{
  await store.initialize();
  assert.throws(()=>bindPH(document.subarray(1),store),/edition bytes/);
  const lookup=bindPH(document,store);
  assert.equal(await lookup(q,tenant),null);
  assert.equal((await store.publish(document,tenant)).status,'PUBLISHED');
  for(const grade of ['DOT 3','DOT 4']){
   const r=await lookup({...q,grade},tenant);
   assert.deepEqual([r.minimum,r.maximum,r.limits,r.grade,r.source.revision],[7,11.5,'INCLUSIVE',grade,q.revision]);
   assert.match(r.evidenceSha256,/^[a-f0-9]{64}$/);
  }
  for(const wrong of [{grade:'DOT 5 SBBF'},{grade:'DOT 5'},{method:'S6.3'},{revision:'current'},{scope:'VEHICLE'}])
    assert.equal(await lookup({...q,...wrong},tenant),null);
  for(const wrong of [{tenantId:randomUUID()},{use:'PUBLIC_ASSISTANT'},{use:'COMMERCIAL_API'}])
    assert.equal(await lookup(q,{...tenant,...wrong}),null);
  assert.equal(await store.withdraw(q.revision,tenant),true);
  assert.equal(await lookup(q,tenant),null);
 }finally{await db.$disconnect()}
});
