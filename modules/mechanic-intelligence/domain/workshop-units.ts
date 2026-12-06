/** Browser-safe unit conversions for validated workshop readings. Callers own tolerance and display precision. */
export type WorkshopLengthUnit = "in" | "mm" | "cm" | "m";
const millimetres: Record<WorkshopLengthUnit, number> = { in: 25.4, mm: 1, cm: 10, m: 1000 };

export function convertWorkshopLength(value: number, from: WorkshopLengthUnit, to: WorkshopLengthUnit = "mm") {
  return from === to ? value : value * millimetres[from] / millimetres[to];
}

export function fahrenheitToCelsius(value: number) {
  return (value - 32) * 5 / 9;
}
