import { fork } from "node:child_process";

// Keep the Next server-only evaluator separate from React DOM rendering. One
// worker per sandbox process, no shared conversation state or result cache.
let worker;
let sequence = 0;
const pending = new Map();
function start() {
  const child = fork(new URL("./intelligence-worker.cjs",import.meta.url), [], {
    execArgv:["--conditions=react-server","--import","tsx"],
    env:Object.fromEntries(["PATH","HOME","TMPDIR","SCD_INTELLIGENCE_DATABASE_URL","SCD_APPLE_DRIVER","GROQ_FREE_API_KEY","SCD_PROSE_FIRST"]
      .filter(key=>process.env[key]).map(key=>[key,process.env[key]])),
  });
  child.on("message", result => pending.get(result.id)?.(result.error ? null : result));
  child.on("exit",()=>{
    if(worker !== child) return;
    worker=undefined;
    for(const resolve of pending.values()) resolve(null);
  });
  child.on("error",()=>child.kill());
  child.unref();
  return child;
}

export function sharedInquiry(profile,turns) {
  if (!process.env.SCD_INTELLIGENCE_DATABASE_URL || pending.size >= 4) return null;
  worker ??= start();
  const child = worker;
  child.channel.ref();
  const id = ++sequence;
  return new Promise(resolve=>{
    const timer=setTimeout(()=>child.kill(),110000);
    pending.set(id,result=>{
      clearTimeout(timer);
      pending.delete(id);
      if(!pending.size) child.channel?.unref();
      resolve(result);
    });
    child.send({id,profile,turns:turns.slice(-5)},error=>{if(error)pending.get(id)?.(null);});
  });
}
