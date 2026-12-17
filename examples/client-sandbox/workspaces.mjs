export const escape = value => String(value).replace(/[&<>"']/g,
  char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const count = value => new Intl.NumberFormat("en-US").format(value);
export const money = (amount, currency) => Number.isSafeInteger(amount) && /^[A-Z]{3}$/.test(currency ?? "")
  ? new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount / 100) : "Pending";
export const dateTime = value => new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short",
}).format(new Date(value));

const marker = (label, tone = "neutral") => `<span class="marker ${tone}">${escape(label)}</span>`;
const table = (headers, rows) => `<div class="table-scroll"><table><thead><tr>${headers.map(label =>
  `<th scope="col">${escape(label)}</th>`).join("")}</tr></thead><tbody>${rows.map(cells =>
  `<tr>${cells.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const card = (title, body) => `<section id="${title.toLowerCase().replace(/[^a-z]+/g, "-")}" class="card"><h2>${escape(title)}</h2>${body}</section>`;
const cardStack = (...cards) => `<div class="stack">${cards.join("")}</div>`;
const chatButton = (label, unit) => `<button type="button" class="chat-action" popovertarget="agent-tools"${unit ? ` data-agent-unit="${escape(unit)}"` : ""}>${escape(label)}</button>`;

const healthLabels = { red: "Service due", orange: "Due soon", green: "On track" };

export function fleetHealth(vehicle) {
  const remaining = vehicle.service_at_miles - vehicle.mileage;
  const tier = remaining <= 0 ? "red" : remaining <= 1000 ? "orange" : "green";
  const score = Math.min(100, Math.max(0, Math.round(75 + remaining / 100)));
  return { ...vehicle, tier, score, remaining, label: healthLabels[tier] };
}

function fleetWorkspace({ fleet, history }) {
  const health = fleet.map(fleetHealth);
  const totals = Object.entries(healthLabels);
  const summary = `<div class="fleet-scorecards">${totals.map(([tier, label]) => `<div class="summary-card ${tier}">
    <span>${escape(label)}</span><strong>${health.filter(row => row.tier === tier).length}</strong></div>`).join("")}</div>`;
  const alerts = table(["Vehicle", "Health", "Service", "Action"], health.map(row => [
    `<strong>${escape(row.unit)}</strong><small>${escape(row.model)} · ${escape(row.location)}</small>`,
    `<strong>${row.score}/100</strong> ${marker(row.label, row.tier)}`,
    `<strong>${escape(row.service)}</strong><small>${count(Math.abs(row.remaining))} mi ${row.remaining < 0 ? "overdue" : "remaining"}</small>`,
    chatButton(row.tier === "green" ? "Review schedule" : "Review service", row.unit),
  ]));
  const imported = history.records.filter(row => row.imported).length;
  const archive = `<p>${imported} of ${history.records.length} sample records imported into the dealer workspace.</p>
    ${table(["Vehicle", "Date", "Service", "Status"], history.records.map(row => [
      escape(row.unit), escape(row.date), escape(row.service), marker(row.imported ? "Imported" : "Ready", row.imported ? "green" : "neutral"),
    ]))}
    ${imported < history.records.length ? '<form method="post" action="/import-lifetime"><button>Import sample lifetime records</button></form>' : ""}`;
  return cardStack(card("Fleet health", summary + alerts), card("Lifetime service records", archive));
}

function supplierWorkspace({ application, successor }) {
  const direct = application.status === "VERIFIED_DIRECT_FIT";
  return cardStack(card("Application review", `<p><strong>Front brake pad kit</strong><small>Sample configuration revision 2</small></p>
    ${marker(direct ? "Verified direct fit" : application.status === "INCOMPATIBLE" ? "Incompatible" : "Fitment needs review", direct ? "green" : "orange")}
    <p>Required companion: reviewed front caliper</p>${chatButton("Run application check")}`),
    card("Supersession review", `<p><strong>Legacy pad kit</strong><small>${successor.status === "POTENTIAL_CANDIDATE"
      ? "Successor kit is a candidate. Check fitment before approval." : "No usable successor evidence."}</small></p>`));
}

function retailerWorkspace({ item, cart, order }) {
  const priced = item.offers.find(row => Number.isSafeInteger(row.amountMinor));
  const product = item.product;
  const title = product?.name ?? "Catalog item unavailable";
  return cardStack(card("Catalog & fitment", `<p><strong>${escape(title)}</strong><small>${escape(product?.id ?? "Unavailable")}</small></p>
    <dl><dt>Price</dt><dd>${money(priced?.amountMinor, priced?.currency)}</dd>
    <dt>Available</dt><dd>${priced?.available ?? 0} sets</dd></dl>
    ${chatButton("Check fitment and add to cart")}`),
    card("Cart & orders", cart ? `<p><strong>${cart.quantity} × ${escape(title)}</strong>
    <small>${money(cart.unitPriceMinor, cart.currency)} per set · Verify stock and price at checkout</small>
    ${cart.vehicleBinding ? `<small>VIN ${escape(cart.vehicleBinding.vehicle.vin)} · Configuration revision ${escape(cart.vehicleBinding.vehicle.configuration.revision)}</small>` : ""}</p>
    ${order ? marker("Simulated order confirmed", "green") : chatButton("Preview checkout")}`
      : order ? marker("Simulated order confirmed", "green") : '<p>Cart is empty. Add an item using the fitment agent.</p>'));
}

function shopWorkspace({ report, booking, slot }) {
  const requirements = report.status === "RESOLVED" ? report.requirements : [];
  return cardStack(card("Repair report", `<p><strong>Front brake pad service</strong>
    <small>${report.status === "RESOLVED" ? "Professionally confirmed · Vehicle configuration revision 2" : "Repair confirmation needs review"}</small></p>
    ${requirements.length ? table(["Required part", "Quantity"], requirements.map(row =>
      [escape(row.itemId), `${row.quantity.value} ${escape(row.quantity.unit)}`])) : '<p>No verified parts list is available.</p>'}
    ${chatButton("Review job requirements")}`),
    card("Appointment requests", booking ? `<p>${marker("Simulated appointment confirmed", "green")}</p>
      <p>${escape(booking.shop)} · ${escape(dateTime(booking.startsAt))}</p>` : slot ?
      `<p>${marker("Slot available", "green")}</p><p>${escape(slot.shop)} · ${escape(dateTime(slot.startsAt))}</p>
      ${chatButton("Preview appointment request")}` : '<p>No eligible slot available.</p>'));
}

const workspaceNavigation = {
  automaker: [["Fleet health", "fleet-health"], ["Lifetime records", "lifetime-service-records"]],
  supplier: [["Applications", "application-review"], ["Supersessions", "supersession-review"]],
  retailer: [["Product catalog", "catalog-fitment"], ["Cart and orders", "cart-orders"]],
  shop: [["Repair report", "repair-report"], ["Appointment desk", "appointment-requests"]],
};

const workspaceContext = {
  automaker: "Review scheduled-service alerts by fleet unit and reconcile archive records before following up.",
  supplier: "Review published application evidence and fitment conditions before approving a catalog change.",
  retailer: "Work from the reviewed Touring Sport. Confirm fitment and current stock before adding a line to the cart.",
  shop: "Use the confirmed repair job to prepare the parts list and find an eligible slot.",
};

export function clientWorkspace({ id, name, data, embedded, connectorUrl, installer }) {
  const pages = { automaker: ["Fleet service overview", fleetWorkspace], supplier: ["Parts application workbench", supplierWorkspace],
    retailer: ["Parts commerce", retailerWorkspace], shop: ["Service appointments", shopWorkspace] };
  const [heading, render] = pages[id];
  const workspaceName = id === "automaker" ? "Example Motors · Dealer & Manufacturer" : name;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(heading)} · ${escape(name)}</title>
<style>
:root{color-scheme:light;font-family:system-ui,sans-serif;background:#f4f6fa;color:#172539}*{box-sizing:border-box}
body{margin:0}header{background:#10243b;color:#f3f7ff;padding:1rem clamp(1rem,4vw,3rem);display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap}
header a{color:#d3e5ff}main{max-width:1380px;margin:auto;padding:clamp(1rem,4vw,3rem)}
h1{font-size:clamp(2rem,5vw,3.1rem);letter-spacing:-.05em;margin:.1rem 0 1.5rem}h2{font-size:1.15rem;margin:.1rem 0 1rem}
.layout{display:grid;grid-template-columns:minmax(180px,250px) minmax(0,1fr);gap:1.25rem;align-items:start}
.stack{display:grid;gap:1rem}.card{background:#fff;border:1px solid #dbe3ee;border-radius:14px;padding:1.2rem;min-width:0}
.fleet-scorecards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem;margin-bottom:1rem}
.summary-card{padding:.85rem;border-radius:10px}.summary-card strong{display:block;font-size:1.8rem}
.marker{display:inline-block;border-radius:6px;padding:.25rem .5rem;font-size:.8rem;font-weight:650}
.green{background:#e5f7ed;color:#12613d}.orange{background:#fff0d9;color:#794602}.red{background:#fce8e8;color:#961d2e}.neutral{background:#eaf0f8;color:#254363}
table{border-collapse:collapse;width:100%;text-align:left}th,td{padding:.72rem .5rem;border-bottom:1px solid #e2e9f1;vertical-align:top}th{color:#526580;font-size:.82rem}
td small, p small{display:block;color:#526580;margin-top:.2rem}button, a{font-weight:650}button{font:inherit;font-weight:650;border:0;border-radius:8px;padding:.7rem 1rem;background:#174379;color:white;cursor:pointer}
a{color:#154983}form{margin-top:1rem}dl{display:grid;grid-template-columns:auto 1fr;gap:.35rem 1rem}dd{margin:0}
.workspace-nav{display:grid;gap:.85rem}.workspace-nav nav{display:grid;gap:.65rem}.workspace-nav p{margin:0;color:#526580;line-height:1.55}
footer{border-top:1px solid #dbe3ee;color:#526580;padding:1.25rem clamp(1rem,4vw,3rem) 5rem;font-size:.875rem}
.chat-action{padding:0;color:#154983;background:none;text-align:left;text-decoration:underline;text-underline-offset:.14em}
.chat-launch{position:fixed;z-index:2;inset:auto max(1rem,env(safe-area-inset-right)) max(1rem,env(safe-area-inset-bottom)) auto;
display:flex;align-items:center;gap:.65rem;border:1px solid #10335f;border-radius:999px;padding:.78rem 1rem;
background:#174379;color:#fff;box-shadow:0 8px 26px #10243b45}
.chat-launch::before{content:"";display:block;width:14px;height:10px;border:2px solid currentColor;border-radius:5px 5px 5px 1px}
.chat-panel{position:fixed;inset:auto max(1rem,env(safe-area-inset-right)) calc(max(1rem,env(safe-area-inset-bottom)) + 3.5rem) auto;
margin:0;width:min(410px,calc(100vw - 2rem));height:min(580px,calc(100dvh - 5.5rem));padding:0;
border:1px solid #dbe3ee;border-radius:16px;overflow:hidden;background:#f7f9fc;color:#172539;box-shadow:0 18px 60px #10243b4d}
.chat-panel:popover-open{display:grid;grid-template-rows:auto minmax(0,1fr)}
.chat-panel iframe{display:block;width:100%;height:100%;border:0;background:#f7f9fc}
.chat-heading{background:#10243b;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:.65rem;padding:.6rem .8rem}
.chat-heading h2{margin:0;font-size:1rem}.chat-heading button{padding:.32rem .62rem;background:#254a70;font-size:.85rem}
button:focus-visible,a:focus-visible{outline:2px solid #3d91ee;outline-offset:3px}
.table-scroll{overflow-x:auto}@media(max-width:850px){.layout{grid-template-columns:1fr}}@media(max-width:450px){.card{padding:.85rem}.summary-card{padding:.5rem}}
</style>
<header><strong>${escape(workspaceName)}</strong><nav aria-label="Workspace shortcuts">
<a href="#workspace">Workspace</a> ·
<a href="${escape(connectorUrl)}">Paired agent and integration guide</a></nav></header>
<main id="workspace"><h1>${escape(heading)}</h1><div class="layout">
<aside class="card workspace-nav"><h2>Workspace</h2><nav aria-label="Workspace sections">${workspaceNavigation[id].map(([label, anchor]) =>
  `<a href="#${anchor}">${escape(label)}</a>`).join("")}</nav><p>${escape(workspaceContext[id])}</p></aside>
${render(data)}</div></main>
<footer>Synthetic demo workspace · ${escape(workspaceName)}</footer>
${installer ?? ""}
${embedded ? `<button type="button" class="chat-launch" popovertarget="agent-tools" popovertargetaction="show">Chat with SupercarDash</button>
<section id="agent-tools" class="chat-panel" popover="auto" role="dialog" aria-labelledby="agent-title">
<div class="chat-heading"><h2 id="agent-title">SupercarDash assistant</h2>
<button type="button" popovertarget="agent-tools" popovertargetaction="hide">Close chat</button></div>
${embedded}</section>${id === "automaker" ? '<script src="/widget-context.js" defer></script>' : ""}` : ""}</html>`;
}
