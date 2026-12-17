import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {modelRequest} from "../../../examples/client-sandbox/groq-semantic.mjs";
import {digest} from "../../../examples/client-sandbox/semantic-investigation.mjs";
const read=file=>readFileSync(file,"utf8").trim().split("\n").map(JSON.parse);
const inputs=new Map(read("inputs.jsonl").map(r=>[r.key,r.input]));
for(const b of read('model.jsonl')){
 const {profile,facts}=inputs.get(b.items[0].key);
 for(const row of b.items)assert.equal(digest({profile,facts,turns:row.turns}),row.key);
 assert.equal(digest(modelRequest(profile,facts,b.items)),b.fingerprint);
}
