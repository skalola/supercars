// Offline experimental model adapter. Apple emits a constrained decision;
// the SDK loop executes the selected local tool and returns its result.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {engineeringObservationState} from "../../../modules/mechanic-intelligence/domain/engineering-perception";
import {units} from "../../../modules/mechanic-intelligence/domain/engineering-units";
import {applicableEngineeringTools,calculateEngineering,toolCatalog} from "../../../modules/mechanic-intelligence/domain/engineering-tools";

const [, , directory, driver] = process.argv;
const loader = createRequire(resolve(directory,"package.json"));
const {generateText,stepCountIs,tool}=await import(pathToFileURL(loader.resolve("ai")).href);
const {createGroq}=await import(pathToFileURL(loader.resolve("@ai-sdk/groq")).href);
const {z}=await import(pathToFileURL(loader.resolve("zod")).href);
const cases = [
  {ask:"An electrical heater draws 3 A at 9 V DC. What power does it dissipate?", value:27, unit:"W"},
  {ask:"A hydraulic piston sees 200 kPa differential over 5 cm². What ideal force results?",value:100,unit:"N"},
  {ask:"A resistor carries 3 A and its resistance is 7 ohm. What is the voltage drop?",value:21,unit:"V"},
  {ask:"A contactor carries 4 A. Can you calculate power without its voltage drop?",value:null,unit:""},
];
for(const item of cases){
  const {active} = engineeringObservationState([item.ask]);
  const available = applicableEngineeringTools(active,"SHOP").filter(t => t.inputs.length===active.length);
  const menu = available.map(t=>({id:t.id,purpose:t.purpose,inputs:t.inputs}));
  for(const arm of ["standalone","tools","verified-tools"]){
    let calls=0, tokens=0;
    const receipts: {op:string;ids:string[];result:ReturnType<typeof calculateEngineering>}[]=[];
    const start=performance.now();
    const adapter=createGroq({apiKey:"offline",fetch:async (_url:unknown,init:RequestInit)=>{
      const wire=JSON.parse(String(init.body));
      assert.ok(++calls<=2);
      const feedback=wire.messages.findLast((m:{role:string})=>m.role==="tool")?.content;
      const choices=arm!=="standalone" && !feedback ? menu.map(t=>t.id) : [];
      const schema={type:"object",properties:{operation:{type:"string",enum:["answer",...choices]},operandIds:{type:"array",items:{type:"string"},maxItems:4},answer:{type:"string"}},required:["operation","operandIds","answer"]};
      const user=JSON.stringify({inquiry:item.ask,...(arm!=="standalone" && {menu:feedback?[]:menu,observations:active.map(q=>({id:q.id,value:q.value,unit:q.unit})),feedback})});
      const system="Answer the vehicle question. If available, use a relevant calculation and supply observation IDs in its required order. Interpret returned evidence. If an operand is missing, identify it.";
      const generation=JSON.parse(execFileSync(driver,[],{input:JSON.stringify({system,user,schema})+"\n",encoding:"utf8",timeout:20000}));
      tokens+=generation.inputTextTokens+generation.outputTextTokens;
      const decision=JSON.parse(generation.raw);
      const using=decision.operation!=="answer";
      const message=using?{role:"assistant",content:null,tool_calls:[{id:"choice",type:"function",function:{name:"calculate",arguments:JSON.stringify({op:decision.operation,ids:decision.operandIds})}}]}:{role:"assistant",content:decision.answer};
      return Response.json({id:"local",created:1,model:"apple-local",choices:[{index:0,message,finish_reason:using?"tool_calls":"stop"}]});
    }});
    const result=await generateText({model:adapter("apple-local"),prompt:item.ask,maxRetries:0,stopWhen:stepCountIs(2),
      tools:arm!=="standalone" && menu.length?{calculate:tool({description:"Use existing observed quantities",inputSchema:z.object({op:z.enum(menu.map(t=>t.id)),ids:z.array(z.string()).max(4)}).strict(),
        execute:async ({op,ids}:{op:string,ids:string[]})=>{
          const readings=ids.map(id=>active.find(q=>q.id===id)).filter(q=>q!==undefined);
          let result=calculateEngineering(op,readings.length===ids.length && new Set(ids).size===ids.length ? readings : []);
          receipts.push({op,ids,result});
          // Rebind the same two observed quantities only if the opposite order
          // is dimensionally valid. Never invent a value or change the tool.
          if (arm==="verified-tools" && !result.ok && result.reason==="INCOMPATIBLE_INPUT" &&
              readings.length===2 && ids.length===2 && ids[0]!==ids[1]) {
            result=calculateEngineering(op,[readings[1],readings[0]]);
            receipts.push({op,ids:[ids[1],ids[0]],result});
          }
          return result;
        }})}:{}
    });
    const verified=receipts.at(-1)?.result;
    const objective=item.ask.split("?")[0].split(/\b(?:calculate|find|determine)\s+/i).at(-1)!.split(/\b(?:without|given|using|from)\b/i)[0];
    const requested=toolCatalog.find(t=>new RegExp("\\b"+t.id.replaceAll("_"," ")+"\\b","i").test(objective));
    const missing=requested?.inputs.filter(d=>!active.some(q=>units[q.unit]===d));
    const prerequisite=missing?.length ? "Obtain the "+missing.join(" and ")+" at the same operating point." : "A validated calculation is required.";
    const answer=arm==="verified-tools" ? verified?.ok ?
      verified.value+" "+verified.unit : prerequisite : result.text;
    console.log(JSON.stringify({arm,inquiry:item.ask,expected:item.value,unit:item.unit,answer,receipts,calls,textTokens:tokens,ms:Math.round(performance.now()-start)}));
  }
}
