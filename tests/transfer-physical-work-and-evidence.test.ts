import assert from "node:assert/strict";
import test from "node:test";
import {resolveEngineeringRequest} from "../modules/mechanic-intelligence/domain/physics/engineering-request";
import {authorizedRelationships} from "../modules/mechanic-intelligence/domain/physics/relationships";
import {calculateEngineering} from "../modules/mechanic-intelligence/domain/engineering-tools";
import {measurementEvidenceGuidance} from "../modules/mechanic-intelligence/domain/measurement-evidence-guidance";
import {diagnosticEvidenceGap} from "../modules/mechanic-intelligence/domain/diagnostic-evidence-gap";
import {operatingPrincipleSubject} from "../modules/mechanic-intelligence/domain/operating-principle-index";
test("work composes with lever torque and honors a withdrawn relationship",()=>{
  const q="A perpendicular 50 N force acts at a 0.2 m moment arm. The lever turns through 3 radians at constant torque. Calculate rotational work.";
  const f=resolveEngineeringRequest([q],"SHOP");
  assert.match(f?.title??"",/30 J/);
  assert.notEqual(resolveEngineeringRequest([q],"SHOP","G",[],authorizedRelationships([]))?.status,"VALIDATED");
  const work=calculateEngineering("rotational_work",[{value:2,unit:"N·m"},{value:180,unit:"deg"}]);
  assert.ok(work.ok && Math.abs(work.value-2*Math.PI)<1e-7);
});
test("capacity and repair attribution use their original operating conditions",()=>{
  const q="A pump feed reads 12 V unloaded. With its normal load connected the feed drops 1.2 V. Can the unloaded reading rule out resistance in the feed?";
  assert.equal(measurementEvidenceGuidance([q])?.electricalPathFinding,"UNLOADED_VOLTAGE");
  assert.match(diagnosticEvidenceGap(["The belt was replaced for a vibration that occurs only on a hot climb. The engine runs smoothly when cold. Is the repair verified?"])?.detail??"",/loaded/);
});
test("identify the verified process behind a fluid-origin question",()=>{
  assert.equal(operatingPrincipleSubject("A/C case drain. What liquid drips out and where does it come from?"),"principle:evaporator");
});
