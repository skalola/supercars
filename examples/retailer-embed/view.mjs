const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => entities[character]);
const statuses = {
  SUPPORTED: "Supported", CONDITIONAL: "Needs confirmation", INCOMPATIBLE: "Incompatible",
  CONFLICTING: "Conflicting evidence", UNKNOWN: "Coverage unknown",
};

function price(amount, currency) {
  if (!Number.isSafeInteger(amount) || typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return "";
  const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency });
  return formatter.format(amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2));
}

export function renderPage({ result, draft, error, retryAfter, csrf }) {
  const solution = result?.solution;
  const requirements = (solution?.requirements ?? []).map((requirement) => `<section>
    <h3>${escape(requirement.component)}</h3>
    ${requirement.excluded ? "<p>Excluded from the basket.</p>" : requirement.candidates.length ? `<ul>${requirement.candidates.map((item) =>
      `<li>${escape(item.name ?? item.reference)} · ${escape(statuses[item.fitment.status] ?? "Review required")}
        ${item.fitment.conditions?.length ? `<p>${escape(item.fitment.conditions.join(", "))}</p>` : ""}
       </li>`).join("")}</ul>` : "<p>No application records available.</p>"}
  </section>`).join("");
  const basket = solution?.basket;
  const total = basket?.total && price(basket.total.amountMinor, basket.total.currency);
  const lines = basket?.lines.map((line) => `<li>${escape(line.reference)} · ${escape(line.packagesNeeded)} packages
    ${escape(price(line.linePriceMinor, line.currency))}</li>`).join("");
  const choices = solution?.clarification?.choices ?? [];
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Example Motor Supply · Parts desk</title>
<style>
  *{box-sizing:border-box} body{margin:0;background:#f3f5f7;color:#15212c;font:1rem/1.5 system-ui}
  header,footer{background:#142b39;color:white;padding:1rem max(1rem,calc((100% - 44rem)/2))}
  main{width:min(100%,46rem);margin:auto;padding:1rem} h1,h2,h3{line-height:1.2}
  section,form{background:white;padding:1rem;border:1px solid #cbd4dc;border-radius:.6rem;margin-block:1rem;overflow-wrap:anywhere}
  section section{padding:0;border:0} textarea,button{font:inherit} textarea{display:block;width:100%;padding:.7rem;margin-block:.4rem}
  button{min-height:44px;padding:.45rem .8rem;margin:.2rem;cursor:pointer} :focus-visible{outline:3px solid #006f70;outline-offset:3px}
  [role=alert]{border-inline-start:.25rem solid #a32522;padding-inline-start:.7rem}
</style></head><body>
<header>Example Motor Supply</header><main>
<h1>Parts desk</h1><p>Retailer integration reference · Start with your Ferrari sandbox.</p>
${error ? `<p role="alert">${escape(error)}${retryAfter ? ` Retry after ${escape(retryAfter)}.` : ""}</p>` : ""}
${result ? `<section aria-labelledby="result-title"><h2 id="result-title">Inquiry result</h2><p>${escape(result.summary)}</p>
${requirements}
${basket ? `<h3>${basket.state === "REVIEWABLE" ? "Reviewable basket" : "Partial basket"}</h3><ul>${lines}</ul>
<p>${total ? `Recorded total ${escape(total)}` : "A complete total is unavailable."}</p><p>Review before quoting.</p>` : ""}
</section>` : ""}
<form method="post" action="/inquiries">
<input type="hidden" name="csrf" value="${escape(csrf)}">
${choices.length ? `<p>Confirm a configuration from the reviewed applications.</p>` : ""}
<label for="message">${choices.length ? "Your clarification or next message" : "Parts inquiry"}</label>
<textarea id="message" name="message" rows="4" maxlength="${result ? 500 : 1000}" required>${escape(draft ?? "")}</textarea>
<button type="submit">Send inquiry</button>
${choices.map((choice) => `<button type="submit" name="choice" value="${escape(choice)}" formnovalidate>${escape(choice)}</button>`).join("")}
<button type="submit" name="reset" value="1" formnovalidate>New inquiry</button>
</form></main><footer>Example Motor Supply · Integration sandbox</footer></body></html>`;
}
