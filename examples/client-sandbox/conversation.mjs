import {fleetHealth} from "./workspaces.mjs";
import { retailerSampleVin } from "./fixtures.mjs";
import { retailerQuoteSnapshot } from "./retailer-fitment.mjs";
import { dateTime, money } from "./workspaces.mjs";

export const conversationProfiles = {
  dealer: {
    greeting: "I can prioritize used inventory for reconditioning and flag missing resale checks.",
    example: "Review inventory readiness",
    intent: /\b(inventory|service|health|alert|maintenance|overdue|reconditioning|resale)\b/i,
    prompt: "Which inventory unit should I check? Try DM-101, DM-208, or DM-305.",
    target: /\bDM-\d{3}\b/i,
  },
  automaker: {
    greeting: "I can report fleet service priorities, review lifetime records and explain vehicle alerts. How can I help?",
    example: "Which service is due?",
    intent: /\b(fleet|service|health|alert|maintenance|overdue)\b/i,
    prompt: "Which fleet unit should I check? Try DM-101, DM-208, or DM-305.",
    target: /\bDM-\d{3}\b/i,
  },
  supplier: {
    greeting: "I can check a part application and explain what evidence it depends on. What part are you reviewing?",
    example: "Do these brake pads fit?",
    intent: /\b(fit|fitment|fits|application|pad|pads|brake)\b/i,
    prompt: "Which application should I check? Try sample-pad-kit for the Touring Sport.",
    target: /\bsample-pad-kit\b/i,
  },
  retailer: {
    greeting: "I can check fitment and stock before adding a verified part to your demo cart. What are you looking for?",
    example: "I need front brake pads",
    intent: /\b(fit|fitment|part|parts|pads?|stock|cart)\b/i,
    prompt: "Which part do you need? This demo covers the front brake pad kit.",
    target: /\bsample-pad-kit\b/i,
  },
  shop: {
    greeting: "I can review the parts on a confirmed repair job, find a slot, and prepare a simulated booking. What do you need?",
    example: "Book an appointment for brake work",
    intent: /\b(appointments?|book|booking|repair|parts?|service|job)\b/i,
    prompt: "What is the confirmed job reference? Try sample-pad-service.",
    target: /\bsample-pad-service\b/i,
  },
};

const reset = "Ask another question or start a new conversation.";
const normalized = text => text.trim().toLowerCase().replace(/[.!?]+$/, "");
const oneSet = /\b(?:one|1)(?:\s+set)?\b/i;
const sampleVehicle = /\btouring\s+sport\b/i;
const namedVehicle = /\b(?:for|on)\s+(?:my\s+|a\s+|the\s+)?[a-z0-9]/i;

function reply(session, text, stage = session.stage) {
  session.stage = stage;
  return text;
}

export async function advanceConversation(session, message, execute) {
  const { client } = session;
  const role = session.profile ?? client;
  const profile = conversationProfiles[role];
  const command = normalized(message);

  if (session.stage === "done") return reset;

  if (session.stage === "cart-approval") {
    if (command === "cancel") return reply(session, "I left the cart as it was.", "done");
    if (command !== "add to cart") return "Reply “add to cart” to add the one verified set, or “cancel”.";
    const result = await execute("cart", session.offer);
    return reply(session, result?.status === "CART_READY"
      ? `I added one front brake pad kit to the demo cart at ${money(result.item.unitPriceMinor, result.item.currency)}. Refresh the workspace to see it. No order was placed.`
      : "I couldn’t add the item. Fitment, stock, or pricing needs another check. Start a new conversation to retry.", "done");
  }

  if (session.stage === "booking-approval") {
    if (command === "cancel") return reply(session, "I left the slot unbooked.", "done");
    if (command !== "confirm booking") return "Reply “confirm booking” to request the simulated appointment, or “cancel”.";
    const result = await execute("confirm");
    return reply(session, result?.status === "SIMULATED_CONFIRMED"
      ? `The simulated booking is confirmed. Receipt ${result.receiptId}. Refresh the workspace to see the booking in Appointment requests.`
      : "I couldn’t confirm that slot. The appointment or job confirmation may have changed. Start a new conversation to check again.", "done");
  }

  if (client === "retailer") return advanceRetailer(session, message, execute);

  if (client === "automaker") {
    const dealer = role === "dealer";
    const inventory = (dealer && /\bfleet\b/i.test(message) && !/\b(population|cohorts?|lifetime|history)\b/i.test(message)) || /\b(inventory|recondition\w*|resale|sale|trade-in)\b/i.test(message);
    const population = /\b(fleet|population|cohorts?|lifetime|history)\b/i.test(message);
    if (dealer ? population && !inventory : inventory) return profile.greeting;
  }
  if (session.stage === "intent" && !profile.intent.test(message) && !profile.target.test(message)) return profile.greeting;
  const targets = new Set([...message.matchAll(new RegExp(profile.target.source, "gi"))].map(match => match[0].toLowerCase()));
  if (targets.size > 1) return reply(session, "Please give me one reference at a time.", "context");
  const [match] = targets;
  if (match) session.target = client === "automaker" ? match.toUpperCase() : match.toLowerCase();
  if (client === "supplier" && namedVehicle.test(message) && !sampleVehicle.test(message)) {
    return reply(session, "I can check the reviewed Touring Sport fixture. Which part are you checking for that vehicle?", "context");
  }
  if (!session.target) return reply(session, profile.prompt, "context");
  if (client === "supplier") {
    if (sampleVehicle.test(message)) session.vehicle = true;
    if (!session.vehicle) return reply(session, "Which vehicle is the kit for? I can check the Touring Sport sample.", "context");
  }

  if (client === "automaker") {
    const result = await execute("fleet-unit", session.target);
    if (!result) return reply(session, "That unit wasn’t found. Try DM-101, DM-208, or DM-305.", "context");
    const { unit, score, label, service, remaining } = result;
    const timing = remaining < 0 ? `${Math.abs(remaining).toLocaleString("en-US")} miles overdue`
      : remaining === 0 ? "due now" : `${remaining.toLocaleString("en-US")} miles remaining`;
    return reply(session, `${unit} is ${label.toLowerCase()} at ${score}/100. The scheduled item is ${service}, ${timing}. The score reflects service timing from the demo fleet record.`, "done");
  }
  if (client === "supplier") {
    const result = await execute("lookup");
    if (result?.status === "VERIFIED_DIRECT_FIT") return reply(session,
      `The sample pad kit is verified for the Touring Sport with the reviewed front caliper (${result.companion}). The supplier application applies to configuration revision ${result.configurationRevision}. Source: ${result.sourceRevisions.map(s => s.id + " revision " + s.revision).join(", ")}.`, "done");
    return reply(session, result?.status === "INCOMPATIBLE" ? "The supplier record excludes this application."
      : "I couldn’t verify this application against the current supplier evidence.", "done");
  }
  const report = await execute("followup");
  if (report?.status !== "RESOLVED") return reply(session, "I need a currently confirmed job before I can propose an appointment.", "done");
  const preview = await execute("handoff");
  const requirements = report.requirements.map(row => `${row.quantity.value} ${row.quantity.unit} of ${row.itemId}`).join(", ");
  if (preview?.status !== "BOOKING_PREVIEW") return reply(session, `The confirmed job needs ${requirements}. No eligible appointment is available right now.`, "done");
  const [slot] = preview.options;
  return reply(session, `The confirmed job needs ${requirements}. ${slot.shop} has a slot on ${dateTime(slot.startsAt)}. Reply “confirm booking” to request this simulated appointment, or “cancel”.`, "booking-approval");
}

async function advanceRetailer(session, message, execute) {
  const vins = new Set(message.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g) ?? []);
  if (vins.size > 1) return reply(session, "Enter one VIN at a time.", "vin");
  const [vin] = vins;
  if (vin) session.vin = vin;
  if (/\b(?:front brake pads?|sample-pad-kit)\b/i.test(message)) session.target = "sample-pad-kit";
  if (!session.target) return reply(session, conversationProfiles.retailer.prompt, "context");
  if (!session.vin) return reply(session, "Which VIN should I check? I’ll look up its reviewed front caliper before checking fitment.", "vin");
  if (normalized(message)==="cancel") return reply(session,"Canceled. No cart change.","done");
  let inlineQuantity=false;
  if (session.stage !== "quantity" || vin) {
    const vehicle = await execute("vehicle");
    if (vehicle?.status === "VIN_NOT_FOUND") {
      session.vin = null;
      return reply(session, "I couldn’t find that VIN in the retailer’s records. Check the VIN and try again.", "vin");
    }
    if (vehicle?.status !== "RESOLVED") {
      return reply(session, "The retailer needs a reviewed front caliper record for this VIN before I can verify fitment.", "vin");
    }
    const request=message.replace(session.vin,"");
    inlineQuantity=/\b(?:quote|price|for) (?:one|1) set\b/i.test(request) &&
      !/\b(?:not|except|two|three|or|instead|another|additional|plus|more|\d+)\b/i.test(request.replace(/\b1 set\b/i,""));
    if (!inlineQuantity && /\b(?:availability|stock)\b/i.test(message)) {
      const offers=await execute("followup");
      if (offers?.soldOut || offers?.status==="OUT_OF_STOCK") return reply(session,"Out of stock. No purchasable offer is available.","done");
    }
    if (!inlineQuantity) return reply(session, `I found ${vehicle.vehicle} and its reviewed front caliper. How many sets do you need?`, "quantity");
  }
  if (!inlineQuantity && (!oneSet.test(message) || !/^(?:one|1)(?:\s+set)?$/.test(normalized(message)))) {
    return "This demo can add one set. Reply “one set” if that’s what you need.";
  }
  const result = await execute("handoff");
  if (result?.status !== "INTERNAL_DRAFT") return reply(session, ({
    INCOMPATIBLE: "The reviewed installed caliper is incompatible with this pad kit.",
    CONDITIONAL_FIT: "The fitment evidence still has an unresolved condition.",
    INSTALLED_CONFIGURATION_REQUIRED: "The current front caliper record needs review before I can verify fitment.",
    OUT_OF_STOCK: "This kit fits the reviewed configuration, but there is no stock available.",
    STOCK_UNVERIFIED: "This kit fits the reviewed configuration, but the stock or price evidence needs to be refreshed.",
  })[result?.status] ?? "I couldn’t verify fitment and a current in-stock offer for this VIN.", "done");
  session.offer = retailerQuoteSnapshot(result);
  return reply(session, `One set fits ${result.vehicle} at configuration revision ${result.revision} and is available at ${money(result.quote.unitPriceMinor, result.quote.currency)}. Review the offer before adding it to the cart.`, "cart-approval");
}

export function conversationActions(client, stage = "intent", target) {
  const action = (label, message) => ({ label, message });
  if (stage === "done") return [];
  if (stage === "vin") return [action("Use sample VIN", retailerSampleVin)];
  if (stage === "quantity") return [action("One set", "one set")];
  if (stage === "client-approval") return [action("Approve","approve"),action("Cancel","cancel")];
  if (stage === "cart-approval") return [action("Add to cart", "add to cart"), action("Cancel", "cancel")];
  if (stage === "booking-approval") return [action("Request appointment", "confirm booking"), action("Cancel", "cancel")];
  switch (client) {
    case "dealer":
    case "automaker": {
      const reports = client === "dealer" ? [action("Review reconditioning", "Review inventory readiness")]
        : [action("Fleet priorities", "Show fleet service priorities"), action("Lifetime records", "Review lifetime history")];
      return [...(target ? [] : reports), ...(target ? [target] : ["DM-101", "DM-208", "DM-305"])
      .map(unit => action(`Review ${unit}`, `Which service is due for ${unit}?`))];
    }
    case "supplier": return [action("Check pad kit fitment", "Does sample-pad-kit fit the Touring Sport?")];
    case "retailer": return [action("Check pad kit and stock", "I need front brake pads.")];
    case "shop": return [action("Review job and appointment", "Book an appointment for sample-pad-service.")];
  }
}

const fact = (label, value) => ({ label, value: String(value) });

export function workflowCard(client, workflow, data) {
  if (!data?.status) return null;
  if (client === "retailer" && workflow === "vehicle" && data.status === "RESOLVED") return {
    title: data.vehicle, facts: [fact("VIN", data.vin), fact("Installed front caliper", data.installed), fact("Configuration revision", data.revision)],
  };
  if (client === "retailer" && workflow === "handoff" && data.status === "INTERNAL_DRAFT") return {
    title: "Front brake pad kit",
    facts: [fact("Fitment", data.vehicle ? `Verified for ${data.vehicle}` : "Reviewed Touring Sport"),
      ...(data.revision ? [fact("Configuration revision", data.revision)] : []),
      ...(data.vehicleBinding ? [fact("Retailer", data.vehicleBinding.seller),
        fact("Inventory as of", new Date(data.quote.inventoryCheckedAt).toISOString()),
        fact("Estimated delivery", data.quote.deliveryDays == null ? "Unverified" : data.quote.deliveryDays+" days")] : []),
      ...(data.available === undefined ? [] : [fact("Stock", `${data.available} sets available`)]),
      fact("Quantity", "One set"), fact("Price", money(data.quote.unitPriceMinor, data.quote.currency)),
      ...(data.revision ? [fact("Evidence", data.quote.evidenceReferences.join(" · "))] : [])],
  };
  if (client === "shop" && workflow === "followup" && data.status === "RESOLVED") return {
    title: "Required parts", facts: data.requirements.map(row => fact(row.itemId, `${row.quantity.value} ${row.quantity.unit}`)),
  };
  if (client === "shop" && workflow === "handoff" && data.status === "BOOKING_PREVIEW") return {
    title: "Available appointment", facts: [fact("Shop", data.options[0].shop), fact("Time", dateTime(data.options[0].startsAt))],
  };
  return { title: { automaker: "Vehicle and service", supplier: "Part application", retailer: "Product fitment", shop: "Service result" }[client],
    facts: [fact("Result", data.status.toLowerCase().replaceAll("_", " ")), ...(data.receiptId ? [fact("Receipt", data.receiptId)] : [])] };
}

export function fleetCard(data) {
  return { title: `${data.unit} · ${data.model}`, facts: [
    fact("Health", `${data.label} · ${data.score}/100`), fact("Scheduled service", data.service),
  ] };
}

// The report uses recorded service timing only. Never infer mechanical clearance from mileage.
export function vehicleReport(rows, records, dealer, cards, inquiry) {
  if (!rows.length) return null;
  const words=inquiry.toLowerCase().replace(/\b([a-z]+)s\b/g,(word,stem)=>rows.some(r=>r.model.toLowerCase().endsWith(" "+stem))?stem:word).replace(/[^a-z0-9]+/g," ");
  const includes=phrase=>(" "+words+" ").includes(" "+phrase.toLowerCase()+" ");
  const filterField=field=>{
    const options=[...new Set(rows.map(field))].filter(Boolean).filter(includes);
    if(options.length) rows=rows.filter(row=>options.includes(field(row)));
  };
  const located=rows.filter(row=>includes(row.location) || includes(row.location.split(" ")[0]) && /showroom$/.test(row.location));
  if(located.length) rows=located;
  const serviceMatches=rows.filter(row=>row.service && (includes(row.service) || includes(row.service.replace(/ service$/i,""))));
  if(serviceMatches.length && /\b(?:remaining|more|less|overdue|target|compare)\b/i.test(inquiry) && !located.length) rows=serviceMatches;
  const plain=inquiry.replace(/(?<=\d),(?=\d{3}\b)/g,"");
  const overrun=plain.match(/\b(\d+)[ -]mile (?:maintenance |service )?overrun\b/i);
  if (overrun) rows=rows.filter(r=>r.remaining===-Number(overrun[1]));
  const add=plain.match(/\b(\d+) (?:more|additional) miles?\b/i)??plain.match(/\b(?:add\w*|another|additional|next|drive\w*|for (?:an? )?)\s*(\d+)[ -]+miles?\b/i);
  const absolute=plain.match(/\b(?:corrected to|odometer (?:reads|of|at)|at exactly|instead at|reaches)\s*(\d+)\b/i);
  if (add||absolute){
    if(rows.length!==1||add&&absolute||/[-−]\d|\d\.\d|\d,\d/.test(plain.replace(/DM-\d+/gi,""))) return "Specify a single unit and one projected odometer or distance.";
    const row=rows[0], miles=absolute?Number(absolute[1]):row.mileage+Number(add[1]);
    if(!Number.isSafeInteger(miles)||BigInt(miles)!==(absolute?BigInt(absolute[1]):BigInt(row.mileage)+BigInt(add[1]))) return "Verify projected mileage.";
    const next=fleetHealth({...row,mileage:miles});
    return "Projection only for "+row.unit+" at "+miles+" miles: "+next.tier+", "+row.service+" "+(next.remaining===0?"due now":Math.abs(next.remaining)+" miles "+(next.remaining<0?"overdue":"remaining"))+". Recorded mileage unchanged.";
  }
  if (/\breminders?\b/i.test(inquiry)) return "Eligible by service timing only: "+(rows.filter(r=>r.tier!=="green").map(r=>r.unit+" ("+r.tier+")").join(", ")||"none")+". No reminder sent.";
  if (!dealer && /\b(?:imported|history|records?|entries|entry)\b/i.test(inquiry) && /\b(?:latest|later|newest|more recent|separate|last|completed)\b/i.test(inquiry)){
    const visits=records.filter(e=>e.imported && rows.some(r=>r.unit===e.unit)).sort((a,b)=>b.date.localeCompare(a.date));
    if(!visits.length) return "No imported service evidence for that selection. Completion is unverified.";
    const last=visits[0];
    return "Latest imported entry: "+last.unit+" "+last.service+" on "+last.date+" at "+last.mileage+" miles."+
      (visits.length===2&&last.unit===visits[1].unit?" Mileage difference: "+Math.abs(last.mileage-visits[1].mileage)+" miles.":"")+" An unrelated entry does not clear scheduled service.";
  }
  const modelName=row=>row.model.replace(/^\d{4} /,"");
  const fullMatch=rows.some(row=>includes(modelName(row)));
  if (fullMatch) filterField(modelName);
  else {
    const trims=new Set(rows.map(modelName).filter(name=>includes(name.split(" ").at(-1))));
    if (trims.size===1) rows=rows.filter(row=>trims.has(modelName(row)));
    if (trims.size>1) return "Specify the full model for the requested trim.";
  }
  if (/\b(?:19|20)\d{2}\b/.test(inquiry) && /model year|year model/i.test(inquiry))
    rows=rows.filter(row=>includes(row.model.slice(0,4)));
  const color=inquiry.toLowerCase().match(/\b(red|orange|green)\b/g)??[];
  if (color.length===1 && !/share|percent|fraction|ratio/i.test(inquiry))
    rows=rows.filter(row=>row.tier===color[0]);
  if (/\boverdue\b/i.test(inquiry) && !/including|within/i.test(inquiry))
    rows=rows.filter(row=>row.remaining<0);
  if (!dealer && /\b(?:no|without|missing) (?:imported |service |lifetime )*(?:records|history)\b/i.test(inquiry))
    rows=rows.filter(row=>!records.some(e=>e.unit===row.unit && e.imported));
  const limit = inquiry.match(/\b(over|above|under|below|within|at least|at most|more than|less than)\s+([0-9,]+)\s*(?:mi(?:les)?\b)?/i);
  if (limit) {
    const n = Number(limit[2].replaceAll(",", ""));
    const op = limit[1].toLowerCase();
    rows = rows.filter(row => op === "within" ? row.remaining <= n :
      op==="at least" ? row.mileage>=n : op==="at most" ? row.mileage<=n :
      ["over","above","more than"].includes(op) ? row.mileage > n : row.mileage < n);
  }
  if (!rows.length) return "No vehicles match the selected filters.";
  const counts = { red: 0, orange: 0, green: 0 };
  for (const row of rows) {
    counts[row.tier]++;
    const card = fleetCard(row);
    const events = records.filter(event => event.unit === row.unit && event.imported);
    card.facts.push(fact("Odometer", row.mileage), fact("Location", row.location), fact("Priority", row.tier), fact("Service timing", row.remaining < 0
      ? `${-row.remaining} miles overdue` : `${row.remaining} miles remaining`));
    if (dealer) card.facts.push(fact("Reconditioning review", {
      red: "Review due service before listing", orange: "Plan upcoming service", green: "Verify inspection and condition",
    }[row.tier]));
    else card.facts.push(fact("Imported history", events.map(event =>
      `${event.date} · ${event.service} at ${event.mileage} miles`).join("; ") || "No imported records"));
    cards.push(card);
  }
  if (/\bcsv\b/i.test(inquiry)) {
    const cell = x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
    return ["unit,model,location,mileage,service,remaining,priority",...rows.map(row=>[row.unit,row.model,row.location,row.mileage,row.service,row.remaining,row.tier].map(cell).join(","))].join("\n");
  }
  if (/\b(group|break\s*down|by (?:model|location|year)|most common|most (?:fleet )?units)\b/i.test(inquiry) && /\b(model|location|year)\b/i.test(inquiry)) {
    const groups=new Map();
    for (const row of rows) {
      const key=/year/i.test(inquiry)?row.model.slice(0,4):/location/i.test(inquiry)?row.location:row.model.replace(/^\d{4} /,"");
      const group=groups.get(key)??{count:0,total:0};
      group.count++;group.total+=row.mileage;groups.set(key,group);
    }
    return [...groups].sort((a,b)=>b[1].count-a[1].count).map(([key,g])=>key+": "+g.count+" vehicles, mean mileage "+(g.total/g.count).toFixed(2)).join(". ");
  }
  if(rows.length===2 && /\b(?:earlier|remaining|overrun|more miles)\b/i.test(inquiry)){
    const [a,b]=rows;
    if(/\bodometers?\b/i.test(inquiry)) return "Odometer difference: "+Math.abs(a.mileage-b.mileage)+" miles.";
    return a.unit+" "+a.service+" ("+a.remaining+" miles to due), "+b.unit+" "+b.service+" ("+b.remaining+" miles to due). Difference: "+Math.abs(a.remaining-b.remaining)+" miles. Negative values mean overdue.";
  }
  const totalMiles = rows.reduce((sum,row)=>sum+row.mileage,0);
  if(!Number.isSafeInteger(totalMiles)||BigInt(totalMiles)!==rows.reduce((sum,row)=>sum+BigInt(row.mileage),0n))
    throw Error("Invalid odometer sum");
  if (/\b(total|sum|combined)\b/i.test(inquiry) && /mileage|odometer|miles/i.test(inquiry))
    return `Combined odometer: ${totalMiles} miles across ${rows.length} vehicles.`;
  if (/\b(average|mean)\b/i.test(inquiry) && /mileage|odometer/i.test(inquiry))
    return `Mean odometer: ${(totalMiles/rows.length).toFixed(2)} miles across ${rows.length} vehicles.`;
  if (/highest|lowest|most miles|fewest miles/i.test(inquiry) && /mileage|odometer|miles/i.test(inquiry)) {
    const ordered = [...rows].sort((a,b)=>a.mileage-b.mileage);
    const row = /lowest|fewest/i.test(inquiry) ? ordered[0] : ordered.at(-1);
    return `${row.unit}: ${row.mileage} miles.`;
  }
  if (rows.length === 2 && /difference|compare|gap/i.test(inquiry))
    return `Odometer difference: ${Math.abs(rows[0].mileage-rows[1].mileage)} miles.`;
  const tier = inquiry.toLowerCase().match(/\b(red|green|orange)\b/);
  if (tier && /share|percent|fraction/i.test(inquiry))
    return `${counts[tier[1]]} of ${rows.length} vehicles are ${tier[1]} (${(100*counts[tier[1]]/rows.length).toFixed(2)}%).`;
  const totals = `${rows.length} vehicle${rows.length===1?"":"s"}: ${counts.red} red, ${counts.orange} orange, ${counts.green} green.`;
  // Paired clients may present the answer as plain text without the cards.
  const selected = rows.length === 1 ? rows[0] : undefined;
  const timing = selected ? ` ${selected.unit} · ${selected.service}, ${Math.abs(selected.remaining)} miles ${selected.remaining < 0 ? "overdue" : "remaining"}.` : "";
  return dealer ? `Inventory reconditioning: ${totals}${timing} Resale readiness is unverified until inspection and repair records are checked.`
    : `Fleet service priorities: ${totals}${timing} ${rows.filter(row => !records.some(e => e.imported && e.unit === row.unit)).length} units without imported history. Service timing alone cannot establish reliability or complete lifetime coverage.`;
}
