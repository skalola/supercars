// A periodic two-level voltage measured at one pair of terminals. The high
// fraction describes voltage polarity at the probes, independent of ON logic.
export function pulseCycle(high: number, low: number, highFraction: number) {
  if (![high, low, highFraction].every(Number.isFinite) || high <= low || highFraction < 0 || highFraction > 1) return;
  const lowFraction = 1 - highFraction;
  return {
    high, low, highFraction,
    mean: high * highFraction + low * lowFraction,
    rms: Math.hypot(high * Math.sqrt(highFraction), low * Math.sqrt(lowFraction)),
  };
}
