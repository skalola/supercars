import { bignumber } from "mathjs";

// Inputs are whole cents, hundredths of a duration, or basis points.
// Round the line total half-up once, then verify with exact integer division.
export function checkedProduct(a,b,divisor) {
  if (![a,b,divisor].every(n=>Number.isSafeInteger(n)&&n>=0) || !divisor) throw Error("Invalid operands");
  const result=bignumber(a).times(b).div(divisor).toDecimalPlaces(0,4).toNumber();
  const expected=(2n*BigInt(a)*BigInt(b)+BigInt(divisor))/(2n*BigInt(divisor));
  if(!Number.isSafeInteger(result)||BigInt(result)!==expected) throw Error("Unverified result");
  return result;
}
const cents = s => Number(s.split(".")[0])*100+Number((s.split(".")[1]??"").padEnd(2,"0"));
const usd = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);
const number = "(\\d{1,7}(?:\\.\\d{1,2})?)";
const hourly = new RegExp("\\$"+number+"\\s*(?:(?:(?:per|/)\\s*(?:an? )?|an? )(?:hours?|hr|h)|hourly)\\b","gi");
const duration = new RegExp("(?<![.\\d,-])\\b"+number+"\\s*(minutes?|mins?|hours?|hrs?)\\b","gi");
const percent = new RegExp("(?<![.\\d,-])\\b"+number+"\\s*(?:%|percent\\b)","gi");
const marginField = name => new RegExp("\\b(?:"+name+")\\s*(?:price|cost|for|of|at|is|=|:)?\\s*\\$"+number+"(?![\\d.,]\\d|\\d)","gi");
export async function businessCalculation(role,text,execute,tools) {
  text=text.replace(/(?<=\d),(?=\d{3}(?:\D|$))/g,"");
  const held=message=>{tools.push({operation:"commercial_calculation",status:"MISSING_EVIDENCE",evidence:[]});return message;};
  const verified=(method,operands,result,message)=>{
    tools.push({operation:"commercial_calculation",status:"VERIFIED",method,operands,resultMinor:result,evidence:[]});
    return message;
  };
  const dollars=(text.match(/\$/g)??[]).length;
  const unsupported=/\b(?:EUR|GBP|AUD)\b|[−-]\s*\d|(?:[0-9]\.[0-9]{3,})|(?:[0-9],[0-9])/i.test(text) || /[-−]\s*\$|\b(discount|coupon|credit|overtime|fee|euros?|CAD)\b/i.test(text);
  if (role==="dealer" && !/mileage margin/i.test(text) && /\b(margin|profit)\b/i.test(text)) {
    const fields=["sale|resale|sell|revenue","purchase|acquisition|bought|paid","reconditioning|recon|repairs?"]
      .map(name=>[...text.matchAll(marginField(name))]);
    if(unsupported||dollars!==3||fields.some(list=>list.length!==1)||/tax|%|percent/i.test(text))
      return held("A gross profit estimate needs sale price, acquisition cost and reconditioning cost for the same vehicle. State each in USD, including zero costs.");
    const [sale,buy,recon]=fields.map(list=>cents(list[0][1]));
    const value=bignumber(sale).minus(buy).minus(recon).toNumber();
    if(!Number.isSafeInteger(value)||BigInt(value)!==BigInt(sale)-BigInt(buy)-BigInt(recon)) return held("Unable to verify the gross profit.");
    return verified("GROSS_PROFIT",{sale,buy,recon},value,`Estimated gross profit from supplied amounts: ${usd(sale)} minus ${usd(buy)} minus ${usd(recon)} = ${usd(value)} before other expenses.`);
  }
  if (["shop","dealer"].includes(role) && /\b(labou?r|hourly|hours?|minutes?|hrs?)\b/i.test(text) && (dollars||/\b(cost|estimate|rate)\b/i.test(text))) {
    const rates=[...text.matchAll(hourly)],times=[...text.matchAll(duration)];
    if (unsupported||rates.length!==1||times.length!==1||dollars!==1||/\b(tax|parts|plus|including)\b|%/i.test(text))
      return held("Provide one labor duration in hours or minutes and one hourly rate in USD for a labor-only estimate.");
    const [,amount,unit]=times[0],rate=cents(rates[0][1]);
    const value=checkedProduct(rate,cents(amount),/^min/i.test(unit)?6000:100);
    return verified("LABOR",{rate,amount,unit},value,`Labor estimate: ${amount} ${unit} at ${usd(rate)} per hour = ${usd(value)}, excluding parts and tax.`);
  }
  if(role==="retailer" && /\bsample-pad-kit\b/i.test(text) && /\b(tax|subtotal|total)\b|%/i.test(text) && !/\b(fit|fitment|compatible|vin|[A-HJ-NPR-Z0-9]{17})\b/i.test(text)) {
    const taxes=[...text.matchAll(percent)];
    const quantity=[...text.matchAll(/\b(one|two|three|\d+)\s+(?:sets?|kits?)\b/gi)];
    const count=quantity.length?({one:1,two:2,three:3}[quantity[0][1].toLowerCase()]??Number(quantity[0][1])):1;
    if(unsupported||dollars||quantity.length>1||!Number.isSafeInteger(count)||count<1||count>100||/\d\.\d+\s+sets?|\b(?:four|five|six|seven|eight|nine|ten)\b/i.test(text)||
       taxes.length>1||(!taxes.length&&/tax/i.test(text)&&!/before tax|pre.tax/i.test(text)))
      return held("Supply one exact set quantity and a single sales-tax percentage for a catalog estimate.");
    const bp=taxes.length?cents(taxes[0][1]):0;
    if(bp>10000) return held("Check the tax rate.");
    const data=await execute("handoff");
    if(data?.status!=="INTERNAL_DRAFT"||data.quote.currency!=="USD") {
      const availability=await execute("followup");
      return held(availability?.soldOut ? "The kit is out of stock. No current purchasable price or tax total can be confirmed." : "No verified current USD offer. Refresh inventory and pricing.");
    }
    const price=data.quote.unitPriceMinor,subtotal=checkedProduct(price,count,1),tax=checkedProduct(subtotal,bp,10000);
    if(!Number.isSafeInteger(subtotal+tax)) return held("Unable to verify the total.");
    return verified("CATALOG_TOTAL",{price,count,bp},subtotal+tax,`Catalog estimate: ${count} × ${usd(price)} plus ${usd(tax)} tax = ${usd(subtotal+tax)}. Shipping excluded. Quantity availability and vehicle fitment require separate checks. No cart change.`);
  }
}
