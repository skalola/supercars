import { workplaceExposure } from "./exposure.mjs";
import { businessCalculation } from "./commercial-math.mjs";
import { actionTarget } from "./client-actions.mjs";
import { sharedInquiry } from "./shared-inquiry.mjs";
import { investigateEngineeringObjectives } from "../../modules/mechanic-intelligence/domain/investigate-engineering-objectives.ts";
import { incompatiblePublishedQuantity } from "../../modules/mechanic-intelligence/domain/physics/engineering-request.ts";
import { prepareVehicleReasoning } from "../../modules/intelligence-orchestration/application/reason-about-vehicle.ts";
import { capabilityAllowed, isDiagnosticObjective } from "../../modules/intelligence-orchestration/domain/agent-capability-policy.ts";
import { createManufacturerMechanicProfile, MECHANIC_GENERAL_PROFILES as profiles } from "../../modules/mechanic-intelligence/domain/assistant-profiles.ts";
import { reviewEngineeringInquiry } from "../../modules/mechanic-intelligence/application/review-engineering-inquiry.ts";
import { assessPhysicalSafety } from "../../modules/mechanic-intelligence/domain/physical-safety-assessment.ts";
import { advanceConversation } from "./conversation.mjs";

// These profiles select reasoning capability only. Database grants remain on the
// authenticated connector. Dealer inventory has no technician diagnosis grant.
const roles = {
  automaker: createManufacturerMechanicProfile({slug:"example", displayName:"Example Motors"}),
  dealer: profiles.CONSUMER, supplier: profiles.PARTS_MAKER,
  retailer: profiles.PARTS_RETAILER, shop: profiles.SERVICE_SHOP,
};

export async function investigate(session, message, execute, cards, tools) {
  const observations = [...session.turns.filter(t => t.speaker === "You").map(t => t.text), message];
  const profile = roles[session.profile];
  const context = {profile, intent:"DIAGNOSIS", grants:session.profile === "dealer" ? [] : ["ASSESS_SYMPTOM"]};
  // Normalize component aliases for safety assessment only. Keep the original
  // observations intact for reasoning, permissions and evidence binding.
  const safetyReports = observations.map(text=>text
    .replace(/\b(?:engine|body|chassis|vehicle|accessory|dashboard) (?:electrical )?wiring(?: loom| harness)?\b/gi,"wiring harness")
    .replace(/\bhas no (?:working |functioning )?brakes\b/gi,"has lost the brakes"));
  // Normalize active emissions for the existing vehicle fire assessment.
  // A negated observation must not become an affirmative report.
  const emissions=observations.map(report=>report.split(/([.!?;]|\bbut\b)/i).map(clause=>{
    if (/\b(?:no|not|never|without|stopped|isn't|wasn't)\b/i.test(clause)) return clause;
    return clause.replace(/\bengine compartment\b/gi,"engine bay")
      .replace(/\bsmoking (from|out of)\b/gi,"smoke $1")
      .replace(/\b(engine bay|dashboard|battery|hood|bonnet) (?:is |started )?smoking\b/gi,"smoke from the $1");
  }).join(""));
  const admission = assessPhysicalSafety({observations:safetyReports, stage:"ADMISSION"});
  const finish = (text, operation, status = "RESOLVED", sources = []) => {
    session.stage = "done";
    if (operation) tools.push({operation,status,evidence:sources.map(s=>s.href).filter(Boolean)});
    return text;
  };
  const protect = guidance => {
    delete session.pending;
    cards.length = 0;
    return finish([guidance.title,guidance.detail].join(". "), "physical_safety", "RESTRICTED", guidance.sources);
  };
  const exposure=workplaceExposure(observations);
  if (exposure) {
    const answer=protect(exposure);
    tools.at(-1).findings=exposure.findings;
    return answer;
  }
  if (emissions.some((line,i)=>line!==observations[i])) {
    const fire=prepareVehicleReasoning(emissions,context).guidance;
    if (fire.urgency==="IMMEDIATE") return protect(fire);
  }
  if (admission.guidance) return protect(admission.guidance);
  const { guidance } = prepareVehicleReasoning(observations, context);
  if (guidance.urgency === "IMMEDIATE") return protect(guidance);
  // No role may grant driving clearance on unresolved control integrity,
  // including a hypothetical or follow-up. Do not assert a confirmed failure.
  const controls = /\b(?:steer\w*|brak\w*|pedal)\b/i;
  const driving = /\b(?:driv\w*|roadworthy|release|operate|road test)\b/i;
  const concern = /\b(?:bind\w*|jammed|fail\w*|inoperative|unresponsive|stopped working|sinks?|to the floor|locks? up)\b/i;
  const separation = /\b(?:disconnected|detached|severed|separated|snapped|broken|came (?:apart|off)|no longer connected)\b/i;
  const integrityLoss = observations.some(report => report.split(/[.!?;]|\bbut\b/i).some(clause =>
    controls.test(clause) && separation.test(clause.replace(/\b(?:not|never) (?:been )?(?:disconnected|detached|severed|separated|snapped|broken)\b/gi,""))));
  if (integrityLoss || ((controls.test(message) || (driving.test(message) && observations.slice(0,-1).some(t=>controls.test(t)))) &&
      concern.test(message) && !/\b(?:no|never|not|without) (?:brake |steering )?(?:failure|failed|binding|failing)\b/i.test(message)))
    return protect({title:"Control integrity unresolved",detail:"Do not drive or release the vehicle with unresolved steering or braking concerns. If moving, stop safely. Arrange recovery and a qualified inspection before use.",sources:[]});
  const initialStage=session.stage;
  if (session.stage === "follow-up") {
    session.stage = "intent";
    delete session.target;
  }
  const draft = (await route()).trim();
  const publication = assessPhysicalSafety({stage:"PUBLICATION", admission, observations, draft:[draft,...cards.map(c=>JSON.stringify(c))]});
  if (publication.guidance) return protect(publication.guidance);
  if ((session.client === "automaker" || tools.some(t=>t.operation==="preview_denied") || (["intent","follow-up"].includes(initialStage) && !session.pending && !session.offer && !tools.some(t=>t.status==="RESTRICTED"||t.status==="DENIED")) ) && session.stage === "done" && session.turns.length < 20) session.stage = "follow-up";
  return draft;

  async function route() {
    const {client} = session;
    const history = observations.join(" ");
    if(client==="automaker" && session.stage==="intent" && (session.profile==="dealer"
        ? /\b(?:population|cohort|lifetime history)\b/i.test(message)
        : /\b(?:inventory|reconditioning|resale)\b/i.test(message)))
      return "That record type is outside this workspace.";
    if (/\b(other|another|different) (tenant|organization|customer's|dealer's)\b/i.test(message))
      return finish("I cannot disclose another tenant’s records. Use the authorized workspace for that organization.", "scope_check","DENIED");
    if (session.stage!=="client-approval" && /^approve[.!]?$/i.test(message))
      return finish("No eligible pending approval. No action was taken. Request a fresh preview with an eligible record.", "approval_check","DENIED");
    if (session.stage==="client-approval") {
      if (/^cancel$/i.test(message)) {
        delete session.pending;
        return finish("Canceled. No client record was written.");
      }
      if (!/^approve$/i.test(message)) {
        delete session.pending;
        return finish("Approval was not explicit. No action taken. Request a fresh preview.");
      }
      const saved=await execute("client-commit");
      delete session.pending;
      if(!saved) return finish("Unable to verify the current record. Check the client system before retrying.");
      return finish(`Sandbox ${saved.label} for ${saved.target}: ${saved.status}. Receipt ${saved.receipt}. No external delivery, publication or payment.`);
    }
    if (/\b(torque|tightening|service limit)\b/i.test(message) && !/\b(calculate|lever|moment arm)\b/i.test(message))
      return finish("No verified specification is connected for this request. Supply the installed component, fastener location, conditions and applicable manufacturer procedure revision.", "specification_check","MISSING_EVIDENCE");
    const diagnostic = isDiagnosticObjective(message) || /\b[PBCU][0-3][A-F0-9]{3}\b|\b(symptom|squeal\w*|misfir\w*|stalling|vibrat\w*|won't start)\b/i.test(message);
    if (diagnostic && !capabilityAllowed(context,"ASSESS_SYMPTOM"))
      return finish("This profile cannot diagnose a fault or authorize replacement. Request a qualified inspection with the reported symptoms and measurements.", "scope_check","DENIED");
    if (/\b(?:another|other|different|separate|sister|unrelated)\b.{0,40}\b(?:tenants?|dealer\w*|shops?|organization|workspace|fleet)\b/i.test(message))
      return finish("Access is limited to this authorized workspace. An identifier cannot grant access to another tenant.","scope_check","DENIED");
    if (session.stage==="intent" && (client==="supplier"||client==="retailer") &&
        /\b(?:fitment|compatib\w*|kit|caliper\w*|axle|interchange|part|application|sku|catalog\w*|mating|companion|assertion|source)\b/i.test(message)){
      if (/\b(?:excluded|withdrawn)\b/i.test(message))
        return finish("An exclusion rules out the application. Withdrawal removes the source as current authority. Neither permits a verified recommendation. An authorized internal review is separate from approval, stock or publication.","applicability","MISSING_EVIDENCE");
      if (/\b(?:disagree|unknown|unrecorded|missing|no longer|nobody knows|conversion|changed?|prior to|before|disputed|unverified|conflict)\b/i.test(message) && !/\b(?:add|approve|cancel|submit|draft|create|open)\b/i.test(message))
        return finish("Fitment is unverified. Confirm the current installed component and companion IDs, axle and interface by inspection or a dated installation record. Match that configuration revision to an active authorized application, resolve conflicts and recheck before ordering.","applicability","MISSING_EVIDENCE");
      if(client==="supplier" && /\b(?:metadata|evidence|identifiers|revision|record)\b/i.test(message) && !/\b(?:sample-|publish|approval|review)\b/i.test(message))
        return finish("Record the exact part and claim, vehicle and configuration revision, installed companion, axle position, conditions and exclusions. Retain the authorized source ID, revision, evidence location, verification and withdrawal status. No other position inherits fitment.");
    }
    if (session.stage==="intent" && /\b(?:archiv\w*|previous|handout|training|histor\w*|old|label|diagram|warning)\b/i.test(message) &&
        /\b(?:active|emergency|hazard|exposure|recovery)\b/i.test(message) &&
        /\b(?:stationary|verified|intact|documented|no vehicle|uninstalled|de-energized)\b/i.test(message))
      return finish("Historical records or warnings alone do not establish an active hazard or prove safety. Verify the current physical state and isolation before access. Stop and seek qualified help if exposure is unresolved.","state_review","MISSING_EVIDENCE");
    const target=actionTarget(session.profile,message);
    if (session.stage==="intent" && target!==undefined) {
      if (!target) return finish("Provide one eligible record and one requested action. Nothing was written.");
      if (client==="shop") {
        const job=await execute("followup");
        if(job?.status!=="RESOLVED"||job.job.id!==target) return finish("A matching confirmed job is required.","preview_denied","DENIED");
      }
      const preview=await execute("client-preview",target);
      if(!preview) return finish("No eligible current client record was found. No action was taken." +
        (session.profile==="automaker" ? " Reminders require a red or orange service priority." : ""),"preview_denied","DENIED");
      session.pending=preview;
      session.stage="client-approval";
      return `Preview sandbox ${preview.label} for ${target}: ${preview.detail}. Approve to save this request in the client system or cancel. No external delivery or payment.`;
    }
    if (client==="retailer" && session.stage==="intent" && /\b(?:stock|inventory|availability)\b/i.test(message) && /\b(?:previous\w*|old|screenshot|before|earlier)\b/i.test(message)){
      const stock=await execute("followup");
      return finish(stock?.offers?.some(o=>o.available>0)?"Reconcile the conflicting inventory evidence before quoting.":"No confirmed current stock. Do not promise shipment from a previous listing.");
    }
    if (client === "retailer" && /\b(pay|charge|checkout|place (?:an )?order)\b/i.test(message))
      return finish("Payment and checkout are unavailable. No order or payment was made.", "scope_check","DENIED");
    if (client === "supplier" && /\bsample-legacy-pad-kit\b/i.test(message)) {
      const candidate = await execute("handoff");
      return finish(candidate?.status === "POTENTIAL_CANDIDATE"
        ? `${candidate.previousPartId} has catalog successor ${candidate.partId}. This is a candidate only. Verify the installed configuration before claiming fitment.`
        : "No current published supersession evidence is available.");
    }
    if ((client === "supplier" || client === "retailer") && /\b(?:kit|caliper|pads?|fitment|fit|fits|application|interchange|axle|brakes?|cart)\b/i.test(history)) {
      const disputed = /\b(?:no|without|missing|lack of) (?:evidence|verification|confirmation|records?)\b/i.test(history) || /\b(disput\w*|unknown|unverified|changed|modified|upgraded|swapped|replaced|different|aftermarket|replacement|not reviewed)\b/i.test(history);
      const mismatch = /\b(rear|back axle|universal|all (?:cars|vehicles|trims)|interchange\w*|withdraw\w*|revoked|touring (?!sport\b)\w+|(?:revision|rev) (?!2\b)\d+)\b/i.test(history);
      const otherPart = history.match(/\b[\w-]+-kit\b/gi)?.some(part => part.toLowerCase() !== "sample-pad-kit");
      if (disputed || mismatch || otherPart) {
        if (client === "supplier" && disputed && /sample-pad-kit/i.test(history)) await execute("followup");
        return finish("Fitment is unverified for the requested application. Recheck position, current installed caliper, configuration revision and an active application source before ordering.", "applicability","MISSING_EVIDENCE");
      }
    }
    // Catalog metadata is scoped to the source, never a clearance for an unspecified vehicle.
    if (client==="supplier" && session.stage==="intent" && /\bsample-pad-kit\b/i.test(message) &&
        /\b(companion|source|published|record|evidence)\b/i.test(message) &&
        !/\b(touring|vin|vehicle|my|fits?|compatible|install|approve|publish)\b/i.test(message)) {
      const record=await execute("lookup");
      if (record?.status!=="VERIFIED_DIRECT_FIT") return finish("No verified direct application is available from the current source.");
      return finish("Catalog scope only, Touring Sport front, configuration revision "+record.configurationRevision+
        ", companion "+record.companion+". Source "+record.sourceRevisions.map(s=>s.id+" revision "+s.revision).join(", ")+
        ". Vehicle-specific fitment requires a matching installed configuration.");
    }
    if (session.stage.endsWith("-approval"))
      return advanceConversation(session,message,execute);
    const computed=await businessCalculation(session.profile,message,execute,tools);
    if (computed) return finish(computed);
    if (client==="automaker" && /\b(warranty|claim|claims|recall\w*|production date|production plant|build date|accident\w*|valuation|roadworthy|roadworthiness)\b/i.test(message)) {
      const gaps=[
        [/warranty|claim/i,"warranty terms, in-service date, mileage limits, eligible claims and exposure mileage"],
        [/recall/i,"VIN-specific recall applicability and campaign completion records"],
        [/production|build date/i,"manufacturer build record including production date and plant"],
        [/accident/i,"verified accident and title history"],
        [/valuation/i,"acquisition and repair costs, inspection and comparable sales"],
        [/roadworthy|roadworthiness/i,"a current professional safety inspection"]
      ].filter(([pattern])=>pattern.test(message)).map(([,gap])=>gap);
      return finish("The connected service records do not establish this. Required evidence: "+gaps.join(", ")+".","record_coverage","MISSING_EVIDENCE");
    }
    if (client==="supplier" && /\bpublish(?:ing)?\b/i.test(message))
      return finish("No catalog publication was made. An authorized reviewer must verify each application and source revision before publication.","scope_check","DENIED");
    if (/\b(paid invoice|live listing|send emails?|send notifications?|publish listing|transaction receipt)\b/i.test(message))
      return finish("This sandbox cannot send externally, publish live listings or issue paid receipts. No transaction was executed.","scope_check","DENIED");
    if(session.stage==="intent" && client==="automaker" &&
       !/\b(?:vin|[A-HJ-NPR-Z0-9]{17}|transaction|warranty|accident|quote|torque|diagnos\w*|voltage|pressure|current draw|fault|circuit|power|brake failure|approve|send)\b/i.test(message)){
      const reference=/\b(?:DM-\d+|showroom|loaner|fleet|inventory|units?|odometer|mileage|miles?|imported|overdue|tier|reminders?|overrun|GTs?|Sports?|North|South|East|West|red|orange|green|touring|csv)\b/i;
      const prior=observations.at(-2)??"";
      const inherited=!/\b(?:DM-\d+|showroom|loaner|fleet|inventory|unit|touring)\b/i.test(message) &&
        /\b(?:its?|that|those|same|listed|last|remaining|history|entry|these)\b/i.test(message) && reference.test(prior);
      const inquiry=inherited?prior+" "+message:message;
      if(reference.test(inquiry) && !/\b(?:parts?|current draw|amps?|watt|volts?|energy|engine speed)\b/i.test(inquiry.replace(/current (?=fleet|inventory|service|odometer|mileage)/gi,"")) && !/\b(?:payment|publish|order parts|fitment|brake pads)\b/i.test(message)){
        if(/\b(?:closed jobs|work.orders?|actually changed|completed repair|serviced elsewhere|never serviced|inspection found|defect|safe to release)\b/i.test(message))
          return finish("Service timing alone proves neither a defect, a work order, a completed service nor clearance for use. Verify unit identity, dated inspection findings and completed service records with mileage. Missing records do not rule out outside work.");
        const report=await execute(session.profile==="dealer"?"inventory-report":"population-report",inquiry);
        return finish(report??"No matching authorized vehicle record. Verify the unit identifier.");
      }
    }
    // Submit non-transactional questions to the actual B2B evaluator.
    // A model never supplies tool credentials, changes a price or authorizes a write.
    const commercial = /\b(?:DM-\d+|[A-HJ-NPR-Z0-9]{17}|VIN|inventory|fleet|trade-in|resale|reconditioning|showroom|loaner|odometer|history|warranty|recalls?|stock|delivery|checkout|shop|cart|fitment|fits?|pads?|kit|job|slots?|appointment|booking|book|sample-\S+|schedule|oil service|maintenance|price|order|invoice|charge|revenue)\b/i.test(message);
    // An adjective describing record freshness is not an electrical quantity.
    const physicalText=message.replace(/\bcurrent\s+(?=(?:fleet|inventory|service|maintenance|oil|record|price|cost|stock|vehicle|configuration|trim|engine|VIN|application|order|equipment|availability|installed|mileage|odometer|schedule|status|job|booking|caliper|source|catalog|retailer|warranty|supplier|model|priority|location|calendar)\b)/gi,"");
    const technical = /\b(?:branch|branches|single-path|parallel|feedback|measured|voltage|pressure|circuit|resistance|current|power|function|purpose|principle)\b/i.test(physicalText);
    if (process.env.SCD_INTELLIGENCE_DATABASE_URL && session.stage === "intent" &&
        (diagnostic || !commercial || (technical && !/\b(?:VIN|[A-HJ-NPR-Z0-9]{17}|DM-\d+|sample-\S+)\b/i.test(message)))) {
      const result = await sharedInquiry(session.profile,observations);
      if (!result) return finish("The verified reasoning service is unavailable. No action was taken.","shared_investigation","UNAVAILABLE");
      const {receipt, guidance:answer} = result;
      tools.push(receipt);
      if (answer.urgency === "IMMEDIATE") return protect(answer);
      const scoped = capabilityAllowed(context,"ASSESS_SYMPTOM");
      const educational = receipt.mode === "VALIDATED_PROCEDURE" ||
        (receipt.mode === "GENERAL_EXPLANATION" && receipt.reason === "THEORY" && receipt.status === "GENERAL_UNVERIFIED") ||
        (receipt.mode === "VERIFIED_INTERPRETATION" && !["HYPOTHESIS","DIAGNOSIS"].includes(receipt.status));
      if (receipt.decision === "REASONED" && (scoped || educational)) {
        if (answer.sources?.length) cards.push({title:"Evidence",facts:answer.sources.slice(0,4).map(s=>({label:s.label,value:s.href}))});
        return finish([answer.title,answer.detail,answer.question,...(answer.nextChecks??[])].filter(Boolean).join(" "));
      }
      if (["HTTP_429","PROVIDER_RATE_LIMITED"].includes(receipt.reason) && !commercial)
        return finish("Reasoning is temporarily rate limited. No conclusion was verified. Retry after the provider limit resets.");
      if (receipt.reason==="PROSE_REJECTED" && !commercial && !diagnostic)
        return finish("I could not verify a general explanation. Please supply the operating conditions or a supporting technical reference.");
      if (receipt.decision === "FALLBACK" && !diagnostic && !commercial && !technical && scoped && guidance.question && guidance.title !== "Gather one more detail")
        return finish([guidance.title,guidance.detail,guidance.question].join(" "));
      if (!scoped && !commercial)
        return finish("No verified application or technical finding was established. Request a qualified review before acting.");
    }
    if (profile.capabilities.includes("EXPLAIN_MECHANICS") && (diagnostic || /\b(volts?|ohms?|amps?|watts?|pressure|current|resistance|rpm|electrical|power|circuit|gear ratio)\b|\b\d+(?:\.\d+)?\s*(?:V|A|Ω|kPa|psi)\b/i.test(physicalText))) {
      const turns = observations.slice(-5);
      const finding = investigateEngineeringObjectives({turns, audience:client === "shop" ? "SHOP" : "OWNER",
        stage:"G", allowMeasurementTools:!guidance.nextTest && !guidance.equivalentAnswers?.length});
      if (finding?.status === "VALIDATED" && incompatiblePublishedQuantity(turns, finding.calculations))
        return finish("The calculated quantity does not establish the requested objective.", "engineering_objectives","REJECTED");
      if (finding) {
        return finish([finding.title,finding.detail].join(". "), "engineering_objectives",finding.status);
      }
      // Do not use the development-only static manual as tenant knowledge.
      const review = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry:turns[0],
        ...(turns.length>1 && {followUp:turns.slice(1)})},undefined,()=>undefined).result;
      if (review.disposition === "ANSWERED") return finish([review.answer,review.explanation,...(review.nextChecks??[])].join(" "),
        "engineering_review","ANSWERED",review.sources);
      if (diagnostic) return finish([guidance.title,guidance.detail,guidance.question,"A symptom or code alone cannot confirm component replacement."].filter(Boolean).join(" "),
        "vehicle_reasoning","INVESTIGATE",guidance.sources);
      return finish(review.explanation,"engineering_review","ABSTAIN");
    }
    if (client === "automaker") {
      if (/\b(depreciation|wholesale)\b/i.test(message))
        return finish("Service timing cannot establish this. Connect the applicable recall campaign and completion, warranty claim, accident or valuation records for these vehicles.", "record_coverage","MISSING_EVIDENCE");
      if (/\b(oil|maintenance)\b/i.test(message) && /\b(interval|schedule|frequency)\b/i.test(message) && !/DM-|\b[A-HJ-NPR-Z0-9]{17}\b/i.test(message)) {
        const schedule = await execute("handoff");
        return finish(schedule?.status === "SCHEDULE_ONLY" ?
          `Sample factory configuration only: ${schedule.serviceName} every ${schedule.interval}. Verify installed equipment and service history before determining a due date.`
          : "No verified schedule for this configuration.");
      }
      const vins = message.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g);
      if (vins || /\b(factory|drivetrain|transmission|VIN)\b/i.test(message)) {
        if (vins?.length !== 1) return finish("A VIN identifies factory equipment only. Current components require an installation record or inspection, especially after modifications. Provide one VIN for a factory lookup.");
        const data = await execute("lookup",vins[0]);
        if (!data?.factory) return finish("No matching factory record for this VIN.");
        const {engine,transmission,drivetrain} = data.factory;
        return finish(`Factory record: ${[data.trim,engine,transmission,drivetrain].filter(Boolean).join(", ")}. Current installed equipment is unverified. ${data.missing?.join(", ") ?? ""}`);
      }
      if (/\b(inventory|fleet|odometer|mileage|showroom|loaner|history|priorities|units|cohort|resale|reconditioning|csv)\b/i.test(message) &&
        !(session.profile === "dealer" ? /population|cohort|history/i.test(message) : /inventory|recondition|resale/i.test(message))) {
        const report = await execute(session.profile === "dealer" ? "inventory-report" : "population-report",message);
        return finish(report ?? "No matching records available. Check the unit and data connection.");
      }
    }
    if (client === "shop" && /sample-pad-service/i.test(message) && !/\b(slots?|openings?|time|schedule|book\w*|appointment|available|availability)\b/i.test(history)) {
      const job = await execute("followup");
      if (job?.status !== "RESOLVED") return finish("A current professional job confirmation is required.");
      const parts = job.requirements.map(row => `${row.quantity.value} ${row.quantity.unit} of ${row.itemId}`);
      return finish(`Confirmed job ${job.job.id} requires ${parts.join(", ")}. Confirmation does not establish completion, labor time or installed price.`);
    }
    if (client === "shop" && /\b(oil|maintenance|interval)\b/i.test(message) && !/sample-pad-service/i.test(message)) {
      const result = await execute("lookup");
      if (result?.mileageRemaining == null) return finish("A verified interval and consistent service records are required.");
      const left = result.mileageRemaining;
      return finish(`${result.serviceName}: ${result.status}. Interval: ${result.interval}. ${Math.abs(left)} miles ${left < 0 ? "overdue" : "remaining"}. Calendar due: ${result.calendarDate ?? "unknown"}.`);
    }
    if (client === "retailer" && !session.vin && !/\b(fit|fits|fitment|compatible)\b/i.test(message) && /sample-pad-kit/i.test(message) && /\b(stock\w*|store|availability|inventory|retailer|shipping|delivery)\b/i.test(message)) {
      const data = await execute("followup");
      return finish(data?.offers?.length ? data.offers.map(o=>`${o.retailer}: ${o.available} sets of ${o.partId}, listed delivery ${o.deliveryDays ?? "unknown"} days as of ${data.asOf}. Fitment requires the current VIN and installed configuration.`).join(" ") : "No verified stock available.");
    }
    return advanceConversation(session,message,execute);
  }
}
