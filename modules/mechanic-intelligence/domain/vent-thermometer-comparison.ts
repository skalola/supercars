import { numeral } from "./measurement-quantity";

const amount = `(${numeral})\\s*°?\\s*([cf])`;
const fixed = new RegExp(`^(?:held|stayed|remained|read|was)(?: steady)?(?: at)? ${amount} (?:both )?(?:before and after|on both (?:runs|passes)|throughout(?: the test)?)$`);
const pair = new RegExp(`^(?:(?:went|changed|moved|fell|rose) from |read |was )?(${numeral})\\s*(?:°?\\s*([cf]))? (?:before and |to |then )${amount}(?: after)?$`);
const instrument = /^(?:the |my |our )?(?:(?:(?:center|centre)[ -])?(vent|outlet)(?: air)?[ -])?(thermometer|temp(?:erature)? probe|probe)[: ]+/;

export function ventThermometerComparison(field: string, followsVentObservation: boolean) {
  const subject = instrument.exec(field);
  if (!subject || (!subject[1] && !followsVentObservation)) return;
  const text = field.slice(subject[0].length);
  const held = fixed.exec(text);
  const changed = pair.exec(text);
  if (!held && !changed) return;
  const before = held?.[1] ?? changed![1];
  const after = held?.[1] ?? changed![3];
  const unit = held?.[2] ?? changed![4];
  if (changed?.[2] && changed[2] !== unit) return;
  const values = [before, after].map(number => Number(number.replaceAll(",", "")));
  if (values.some(value => !Number.isFinite(value) || value < (unit === "c" ? -273.15 : -459.67))) return;
  const trend = values[0] === values[1] ? "stayed unchanged" : values[0] > values[1] ? "fell" : "rose";
  if ((/^rose /.test(text) && trend !== "rose") || (/^fell /.test(text) && trend !== "fell")) return;
  const suffix = " °" + unit.toUpperCase();
  const detail = trend === "stayed unchanged" ? `The vent thermometer read ${before}${suffix} both before and after airflow was added.`
    : `The vent thermometer measured ${before}${suffix} before and ${after}${suffix} after airflow was added.`;
  return { trend, detail } as const;
}

// A recorded mounting location can establish which temperature is still
// missing even when the note contains no numerical reading from this probe.
export function otherThermometerLocation(field: string) {
  return /^(?:(?:the|my|our) )?(?:thermometer|(?:temp(?:erature)? )?probe) (?:was |is )?(?:clipped|attached|mounted|placed|located) (?:to|at|on|in) (?:the )?(grill[e]?|condenser inlet|radiator|outside air|ambient air)(?:,? (?:not|instead of) (?:at |in )?(?:the )?(?:center |centre )?(?:vent|outlet))?$/.exec(field)?.[1];
}
