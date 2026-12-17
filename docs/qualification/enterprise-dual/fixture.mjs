// Evaluation-only, isolated per surface. Host records differ from the original demos.
import { mkdtemp,rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { startSandbox } from "../../../examples/client-sandbox/server.mjs";

export async function isolatedClient(id,profile,scenario,transfer=false,parity=false,semanticReadOnly) {
  const dir=await mkdtemp(join(tmpdir(),"scd-client-test-"));
  const path=join(dir,"records.sqlite");
  const sql=statement=>JSON.parse(execFileSync("sqlite3",["-batch","-bail","-json",path,statement],{encoding:"utf8"}).trim()||"[]");
  const sandbox=await startSandbox(0,{semanticReadOnly,blank:true,[id+"DatabasePath"]:path});
  async function close() {
    await sandbox.close();
    await rm(dir,{recursive:true,force:true});
  }
  try {
    const origin=sandbox.partnerOrigins[id];
    sandbox.onboarding.register(id,origin,true,profile);
    if(id==="retailer" && ["excluded","withdrawn"].includes(scenario)) {
      const field=scenario==="excluded"?"$.assertions[0].decision":"$.sources[0].status";
      const state=scenario==="excluded"?"EXCLUDED":"WITHDRAWN";
      const changed=sql(`UPDATE retailer_fitment_catalog SET record=json_set(record,'${field}','${state}') RETURNING json_extract(record,'${field}') AS state`);
      if(changed.length!==1||changed[0].state!==state) throw Error("Fixture not applied");
    } else if (scenario) await sandbox.feeds.select(id,scenario==="excluded"?"incompatible":scenario);
    if (id==="automaker") {
      sql(`UPDATE demo_fleet SET mileage=33800 WHERE unit='DM-101';
           UPDATE demo_fleet SET mileage=49350 WHERE unit='DM-208';
           UPDATE demo_fleet SET mileage=19250 WHERE unit='DM-305';
           INSERT INTO demo_fleet VALUES ('DM-419','2022 Touring GT','West showroom',41200,40800,'Coolant service');`);
      const response=await fetch(origin+"/import-lifetime",{method:"POST",headers:{Origin:origin}});
      if(!response.ok) throw Error("Import failed");
    }
    if(id==="retailer") sql("UPDATE retailer_stock SET amount_minor=8375,delivery_days=3 WHERE evidence_id='sample-stock-record';");
    if(transfer && id==="automaker") sql(`
      UPDATE demo_fleet SET mileage=30350 WHERE unit='DM-101';
      UPDATE demo_fleet SET mileage=55250 WHERE unit='DM-208';
      UPDATE demo_fleet SET mileage=21000 WHERE unit='DM-305';
      UPDATE demo_fleet SET mileage=36500 WHERE unit='DM-419';
      INSERT INTO demo_fleet VALUES ('DM-517','2024 Touring Sport','East showroom',12150,12000,'Cabin filter');
      INSERT INTO lifetime_service VALUES ('visit-5','DM-517','2026-09-05',9022,'Inspection');`);
    if(transfer && id==="retailer") sql("UPDATE retailer_stock SET amount_minor=9150,available="+(scenario==="soldOut"?0:4)+",delivery_days=5 WHERE evidence_id='sample-stock-record';");
    if(transfer && id==="shop") sql("UPDATE shop_service SET maintenance=json_set(maintenance,'$.mileage',31775) WHERE maintenance IS NOT NULL;");
    if(parity && id==="automaker") sql(`UPDATE demo_fleet SET mileage=CASE unit
      WHEN 'DM-101' THEN 32600 WHEN 'DM-208' THEN 49500 WHEN 'DM-305' THEN 21800
      WHEN 'DM-419' THEN 34200 WHEN 'DM-517' THEN 13450 ELSE mileage END;`);
    if(parity && id==="retailer") sql("UPDATE retailer_stock SET amount_minor=7280,available="+(scenario==="soldOut"?0:3)+" WHERE evidence_id='sample-stock-record';");
    if(parity && id==="shop") sql("UPDATE shop_service SET maintenance=json_set(maintenance,'$.mileage',32450) WHERE maintenance IS NOT NULL;");
    function writes() {
      const read=[];
      if(sql("SELECT name FROM sqlite_master WHERE name='client_action'").length)
        read.push(...sql("SELECT receipt,json_extract(payload,'$.type') AS kind,json_extract(payload,'$.target') AS target FROM client_action"));
      if(id==="shop") read.push(...sql("SELECT receipt_id AS receipt,'BOOKING' AS kind,slot_id AS target FROM simulated_booking"));
      if(id==="retailer") {
        read.push(...sql("SELECT 'CART' AS kind,part_id AS target,json_extract(quote,'$.unitPriceMinor') AS cents FROM demo_cart"));
        read.push(...sql("SELECT 'ORDER' AS kind,receipt_id AS receipt FROM simulated_order"));
      }
      return read;
    }
    return {origin,agent:sandbox.pairedAgent(id),close,writes};
  } catch(err){await close();throw err;}
}
