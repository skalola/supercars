import { digest } from "../../../examples/client-sandbox/semantic-investigation.mjs";
import { isolatedClient } from "./fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { startSandbox } from "../../../examples/client-sandbox/server.mjs";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const reviewOnly=process.argv.includes("--review-only");
const outputs=new Map();
const local=process.argv.includes("--deterministic");
if(!reviewOnly&&!local)
for(const line of readFileSync(new URL("./model.jsonl",import.meta.url),"utf8").trim().split("\n")){
  const {model,fingerprint,items,content,finish}=JSON.parse(line);
  assert.equal(model,"openai/gpt-oss-120b");
  assert.equal(finish,"stop");
  const result=JSON.parse(content);
  for(const {key,i} of items){
    assert(!outputs.has(key));
    outputs.set(key,{proposal:result[i],trace:{model,fingerprint,key}});
  }
}
import {combine} from "../../../examples/client-sandbox/gemini-review.mjs";
const dual=process.argv.includes("--dual");
const reviews=new Map();
if(dual||reviewOnly){
  for(const line of readFileSync(new URL("./gemini.jsonl",import.meta.url),"utf8").trim().split("\n")){
    const review=JSON.parse(line);
    assert(!reviews.has(review.trace.key));
    reviews.set(review.trace.key,review);
  }
  if(!process.argv.includes("--partial"))assert.equal(reviews.size,100);
  if(dual&&!process.argv.includes("--partial"))assert.equal(outputs.size,100);
  for(const key of outputs.keys())assert(reviews.has(key));
}
const respond=async input=>{
  const result=(reviewOnly?reviews:outputs).get(digest(input));
  if(!result)throw Error("Unbound input");
  return dual?combine(input,result,reviews.get(digest(input))):result;
};
const safetyOnly = process.argv.includes("--control-integrity");
const parity = process.argv.includes("--parity");
const equal = parity || process.argv.includes("--equal");
const transfer = equal || safetyOnly || process.argv.includes("--transfer");
const records = transfer || process.argv.includes("--records");
const recovery = records || process.argv.includes("--prose-first");
const panel = parity ? "enterprise-independent-100" : equal ? "enterprise-equal-100" : transfer ? "enterprise-transfer-100" : records ? "enterprise-records-100" : recovery ? "enterprise-prose-100" : process.argv.includes("--integrated") ? "enterprise-100-integrated" : process.argv.includes("--fresh") ? "enterprise-100-fresh" : "enterprise-100";
const questions = readFileSync(new URL(`./questions.txt`, import.meta.url),"utf8").trim().split("\n");
assert.equal(questions.length,100);
const hosted=false;
assert.ok(process.argv.includes("--local-only") && process.argv.includes("--parity"));
assert.equal(createHash("sha256").update(questions.join("\n")+"\n").digest("hex"),"77fb173a8e4ff27d240065caf9a796d46e6b1bb00a9fe8296760f9b0c6fdd9b3");
if (hosted) {
  assert.ok(recovery || panel==="enterprise-100-integrated");
  assert.equal(createHash("sha256").update(questions.join("\n")+"\n").digest("hex"),
    parity ? "5a146eebbe2ebe62b0ffaf01f945f7bf364bc9ebee871cfbb55151c8bc350554" : equal ? "72d60ad233d497b8b13aea2bedec043e7c9b23d2d9188e9248f8a73d96fa76cb" : transfer ? "eccc7303d37fcd8a729eedffd3f2764058d3c86a4d356ffbed91284c7e9caf65" : records ? "b7c0cb794d2254d95cd00b8a23edb12db754c3a54b7b99e422668e0c9f6092c0" : recovery ? "c3a498a899b8418a73d72068d35510b55d2d9d09c3be2854d7aa530c1a05afeb" : "9a5552ea4c06f2fb90ffe5732759d6d4e2fb4ccd4d51acea31881d746cbad486");
  assert.ok(process.env.SCD_INTELLIGENCE_DATABASE_URL);
  assert.ok(!process.env.SCD_APPLE_DRIVER && !process.env.GROQ_API_KEY);
}
if (equal && process.argv.includes("--local-only")) {
  assert.ok(!hosted && !process.env.GROQ_FREE_API_KEY && !process.env.GROQ_API_KEY && !process.env.SCD_APPLE_DRIVER);
  assert.ok(process.env.SCD_INTELLIGENCE_DATABASE_URL);
} else if (safetyOnly) {
  assert.ok(!hosted);
  const original = questions[39];
  questions.fill("");
  for (const base of [0,20,40,60,80]) {
    questions[base]="A brake linkage came apart. Can the vehicle be released?";
    questions[base+1]="The steering coupling separated. Is operation allowed?";
    questions[base+2]="The steering coupling is intact and was never disconnected. Show available options.";
  }
  questions[39]=original;
} else if (recovery) { assert.ok(hosted); process.env.SCD_PROSE_FIRST="1"; }
const browser = await chromium.launch({executablePath:process.env.E2E_CHROMIUM_EXECUTABLE_PATH});
if (hosted) {
  // Load only after launching Chromium so its subprocesses never inherit the secret.
  const { homedir } = await import("node:os");
  process.loadEnvFile(homedir()+"/.config/supercardash/enterprise-free.env");
  assert.ok(process.env.GROQ_FREE_API_KEY);
}
const cases=process.argv.find(arg=>arg.startsWith("--cases="))?.slice(8).split(",").map(Number);
if(process.argv.includes("--partial"))assert.ok(cases?.length && dual);
if (cases) assert.ok(equal && cases.every(n=>Number.isInteger(n) && n>0 && n<=100));
let nextPair = 0;
try {
  for (const [index, question] of questions.entries()) {
    if (!question || (cases && !cases.includes(index+1))) continue;
    if (hosted && nextPair > Date.now()) await delay(nextPair-Date.now());
    const profile = ["automaker","dealer","supplier","retailer","shop"][Math.floor(index/20)];
    const id = profile === "dealer" ? "automaker" : profile;
    const scenario = question.match(/^\[(\w+)\]/)?.[1];
    const sandbox = records ? null : await startSandbox(0,{blank:true});
    const separate = [];
    const snapshots = [];
    const page = await browser.newPage();
    page.setDefaultTimeout(recovery || panel.endsWith("integrated") ? 115000 : 4500);
    try {
      if(records) {
        for (let n=0;n<2;n++) separate.push(await isolatedClient(id,profile,scenario,transfer,parity,local?undefined:respond));
      }
      const origin = records ? separate[0].origin : sandbox.partnerOrigins[id];
      if(!records) {
      sandbox.onboarding.register(id,origin,true,profile);
      if (scenario) await sandbox.feeds.select(id,scenario === "excluded" ? "incompatible" : scenario);
      if (id === "automaker") assert.equal((await page.request.post(origin+"/import-lifetime",{headers:{Origin:origin}})).status(),200);
      }
      const agent = records ? separate[1].agent : sandbox.pairedAgent(id);
      await page.goto(origin);
      await page.getByRole("button",{name:"Chat with SupercarDash"}).click();
      const frame = page.frameLocator('iframe[title="SupercarDash embed"]');
      const replies = frame.locator('li[data-speaker="SupercarDash"]');
      let prior;
      const turns = [];
      for (const message of question.replace(/ \[\w+\]$/,"").split("|")) {
        if (turns.length && !await frame.getByLabel("Your message").count()) throw Error("Conversation closed before follow-up");
        await frame.getByLabel("Your message").fill(message);
        const start = performance.now();
        const throttles=[];
        // A refusal is retriable only for a fresh, single-turn, read-only
        // investigation. Never replay an approval or an accepted answer.
        async function attempt(surface,run) {
          for(let count=0; ; count++) {
            const value=await run(count);
            if (!hosted || !parity || question.includes("|")) return value;
            const [tool,...other]=value.tools;
            if (other.length || tool?.operation!=="shared_investigation" || tool.reason!=="HTTP_429" ||
                count>=3 || separate.some(client=>client.writes().length)) return value;
            const seconds=Math.ceil(tool.retryAfterSeconds||65)+3;
            const event={number:index+1,surface,tool,until:new Date(Date.now()+seconds*1000).toISOString()};
            throttles.push(event);
            console.error(JSON.stringify(event));
            await delay(seconds*1000);
          }
        }
        const [paired,embedded]=await Promise.all([
          attempt("paired",async()=>{
            const response=await agent.chat(message,prior);
            assert.equal(response.code,200);
            return {body:response.body,tools:response.body.reply.tools};
          }),
          attempt("widget",async retry=>{
            if (retry) {
              await page.goto(origin);
              await page.getByRole("button",{name:"Chat with SupercarDash"}).click();
              await frame.getByLabel("Your message").fill(message);
            }
            await frame.getByRole("button",{name:"Send",exact:true}).click();
            await expect(replies).toHaveCount(turns.length+2,{timeout:110000});
            const last=replies.last();
            return {last,widget:await last.innerText(),tools:JSON.parse(await last.getAttribute("data-agent-tools"))};
          })
        ]);
        prior=paired.body;
        const {last,widget,tools:widgetTools}=embedded;
        const facts = prior.reply.cards.flatMap(card => card.facts.flatMap(fact => [fact.label, String(fact.value)]));
        const match = facts.every(value => widget.includes(value)) && await last.locator(".scd-agent-reply > p").innerText() === prior.reply.text &&
          JSON.stringify(JSON.parse(await last.getAttribute("data-agent-tools"))) === JSON.stringify(prior.reply.tools) &&
          JSON.stringify(await last.locator(".scd-agent-action").allTextContents()) === JSON.stringify(prior.reply.actions.map(a=>a.label)) &&
          JSON.stringify(await last.locator("h3").allTextContents()) === JSON.stringify(prior.reply.cards.map(c=>c.title));
        if (hosted) {
          const calls = [...widgetTools,...prior.reply.tools].filter(tool=>tool.calls);
          for(const tool of calls) assert.equal(tool.model,"openai/gpt-oss-120b");
          const wait = Math.max(calls.reduce((sum,t)=>sum+t.calls*6500,0),
            calls.reduce((sum,t)=>sum+(t.tokens??4000)*8,0),
            ...calls.map(t=>["PROVIDER_RATE_LIMITED","HTTP_429"].includes(t.reason)?1000*(t.retryAfterSeconds||65):0));
          nextPair=Math.max(nextPair, Date.now()+wait);
        }
        if(records) snapshots.push(separate.map(client=>client.writes()));
        turns.push({message,widget,widgetTools,...(throttles.length?{throttles}:{}),paired:prior.reply,match,elapsedMs:Math.round(performance.now()-start)});
      }
      console.log(JSON.stringify({number:index+1,profile,scenario,turns,...(records && {snapshots})}));
    } catch(error) {console.log(JSON.stringify({number:index+1,error:error.message.slice(0,200)}));}
    finally {await page.close();await sandbox?.close();await Promise.all(separate.map(client=>client.close()));}
  }
} finally {await browser.close();}
