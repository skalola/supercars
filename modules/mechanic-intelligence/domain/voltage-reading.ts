export const voltagePattern = /(?<![\w.,])[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)[ \t]*(?:millivolts?|mV|volts?|VDC|V)\b/gi;

export function voltsFromReading(raw: string) {
  return Number.parseFloat(raw.replace(",", ".")) / (/mV|millivolt/i.test(raw) ? 1000 : 1);
}
