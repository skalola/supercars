const quantity = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
export const measuredCurrent = String.raw`(?<amps>${quantity})\s*(?<unit>mA|milliamps?|A|amps?)`;
export const measuredDrop = String.raw`(?<drop>${quantity}\s*(?:mV|millivolts?|V|volts?))`;

export function amperesFromReading(amps?: string, unit?: string) {
  return amps === undefined ? undefined : Number(amps) / (/^m/i.test(unit ?? "") ? 1000 : 1);
}
