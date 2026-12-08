export const cognitiveRevision = "grounded-engineering-v3";
export type GroundedPublishedObjective = {
  assertionId: string;
  sourceRevision: string;
  coveredResults: string[];
};

export type KnowledgePassage = {
  text: string;
  relation?: { subject: string; predicate: string; object: string };
  source: { label: string; href: string };
  sourceRevision?: string;
  assertionIds?: string[];
  groundedObjective?: GroundedPublishedObjective;
};
