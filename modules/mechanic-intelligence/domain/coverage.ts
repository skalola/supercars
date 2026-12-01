export const MECHANIC_COVERAGE_SYSTEMS = [
  { id: "starting-charging", label: "Starting and charging" },
  { id: "powertrain", label: "Powertrain" },
  { id: "cooling", label: "Cooling" },
  { id: "brakes", label: "Brakes" },
  { id: "suspension-steering", label: "Suspension and steering" },
  { id: "high-voltage", label: "High voltage" },
] as const;

export function buildMechanicCoverageMatrix(makes: readonly { slug: string; displayName: string }[]) {
  return makes.map(({ slug, displayName }) => ({
    makeSlug: slug,
    displayName,
    identityRoute: "CONFIGURED" as const,
    systems: MECHANIC_COVERAGE_SYSTEMS.map(({ id }) => ({
      system: id, diagnosticCoverage: "NOT_VALIDATED" as const,
    })),
  }));
}
