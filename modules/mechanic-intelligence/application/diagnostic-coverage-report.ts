import { automotiveCompetencyCoverage } from "../domain/automotive-competencies";
import { engineeringEvidenceCoverage } from "../domain/engineering-assertions";
import { listSourceBackedMechanicFamilies, MECHANIC_100_VERSION } from "../domain/mechanic-100";

export function diagnosticCoverageReport() {
  const taxonomy = automotiveCompetencyCoverage();
  const engineering = engineeringEvidenceCoverage();
  const assertionCounts = new Map(engineering.domains.flatMap(({ coverage }) =>
    coverage.map(({ id, candidates }) => [id, candidates] as const)));
  const families = listSourceBackedMechanicFamilies().map(({ id, system, technicalReview, family }) => ({
    id, system, technicalReview, competencyIds: family.competencyIds,
  }));
  const domains = taxonomy.domains.map(({ code, label, phase, concepts }) => {
    const coverage = concepts.map(({ id, label: conceptLabel }) => ({
      id,
      label: conceptLabel,
      engineeringCandidates: assertionCounts.get(id) ?? 0,
      diagnosticFamilyIds: families.filter(({ competencyIds }) => competencyIds.includes(id)).map(({ id: familyId }) => familyId),
    }));
    return {
      code, label, phase, coverage,
      conceptsWithoutLinkedDiagnosticFamilies: coverage.filter(({ diagnosticFamilyIds }) => !diagnosticFamilyIds.length).length,
    };
  });
  const foundation = domains.filter(({ phase }) => phase === "FOUNDATION").flatMap(({ coverage }) => coverage);
  return {
    competencyVersion: taxonomy.version,
    diagnosticCatalogVersion: MECHANIC_100_VERSION,
    summary: {
      foundationConcepts: foundation.length,
      conceptsWithEngineeringCandidates: foundation.filter(({ engineeringCandidates }) => engineeringCandidates > 0).length,
      conceptsWithLinkedDiagnosticFamilies: foundation.filter(({ diagnosticFamilyIds }) => diagnosticFamilyIds.length > 0).length,
      sourceBackedFamilies: families.length,
      familiesPendingIndependentReview: families.filter(({ technicalReview }) => technicalReview === "PENDING_INDEPENDENT_REVIEW").length,
      familiesPendingOwnerTest: families.filter(({ technicalReview }) => technicalReview === "PENDING_OWNER_TEST").length,
      sourceBackedFamiliesWithoutFoundationLinks: families.filter(({ competencyIds }) => !competencyIds.length).length,
    },
    domains,
    families,
  };
}
