/** The opening report and the two latest updates within an already selected investigation. */
export function inquiryWindow(observations: readonly string[]): string[] {
  return observations.length <= 3 ? [...observations] : [observations[0], ...observations.slice(-2)];
}
