import type { GroundedPublishedObjective } from "../../domain/cognitive-contract";
import { matchedLoadedPath, voltageBalance } from "../../domain/loaded-path-experience";
import { readInquiryMessage } from "../../domain/inquiry-context";
import { workshopComparisonSubject, workshopTheorySubject } from "../../domain/workshop-relationship-index";
import { operatingPrincipleSubject } from "../../domain/operating-principle-index";
import { directUnitConversion } from "../../domain/engineering-perception";
import { units } from "../../domain/engineering-units";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import civilianFacets from "@/data/mechanic-manuals/civilian-principles-v1.json";
import { approvedObjectiveAssertion, publishedObjectiveCandidates } from "./published-objective-coverage";

import { findArmyManualPassage } from "../army-manual-retrieval";
import { asksForManualExplanation, manualInquiryKind } from "../../domain/manual-grounding";

export type KnowledgeContext = {
  telemetry?: { queries: number };
  channel: "CONSUMER_DISPLAY" | "B2B_API";
  tenant?: string;
  modelId?: string;
  variantId?: string;
  provider?: boolean;
  observations?: readonly string[];
  systems?: readonly string[];
  codes?: readonly string[];
  measurements?: readonly string[];
  /** Verified target and condition labels from an unresolved objective in this inquiry. */
  unresolvedObjective?: readonly string[];
};
export type PublishedEdge = {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  scope: string;
  statement: string;
  conditions: string[];
  publishedAt: Date;
  locator: string;
  name: string;
  url: string;
  license: string;
  sourceCode?: string;
  revision: string;
  operatingPrinciple?: boolean;
  workshopRelationship?: boolean;
  lexicalMatches?: number;
  groundedObjective?: GroundedPublishedObjective;
};

const generalUse = ["EXPLAINED_BY", "DEPENDS_ON", "PRODUCES", "PERFORMS", "PART_OF"];

// Use the primary inquiry first, then bounded observations/dimensions. Never send a VIN to a knowledge source.
function searchExpression(inquiry: string, context: Partial<KnowledgeContext>) {
  const stop = new Set(
    "the and for are was were its can has use any also more work purpose role function what why how which should could would does cause with than then this that from have into about need please when where before after given help there under using".split(
      " ",
    ),
  );
  const conversion = directUnitConversion([inquiry]);
  const fragments = [
    ...(conversion ? [units[conversion.from], "conversion"] : []),
    ...(/\bbar\b/i.test(inquiry) && /\b(?:Pa|pascals?)\b/.test(inquiry) ? ["pressure pascals"] : []),
    inquiry,
    ...(context.codes ?? []),
    ...(context.systems ?? []),
    ...(context.measurements ?? []),
    ...(context.observations ?? []).slice(-2),
  ];
  const terms = fragments
    .flatMap(
      (t) =>
        t
          .slice(0, 500)
          .toLowerCase()
          .match(/[a-z][a-z0-9]{2,24}/g) ?? [],
    )
    .filter((t) => !stop.has(t) && !/^[a-hj-npr-z0-9]{17}$/.test(t));
  return [...new Set(terms)].slice(0, 24);
}

// An explicit identifier must bind to an exact graph endpoint. A neighboring code or SKU is a different item.
export function inquiryIdentifiers(inquiry: string) {
  const text = inquiry.slice(0, 500);
  const codes = [...text.matchAll(/\b[PCBU][0-3][0-9A-F]{3}\b/gi)].map(m => "code:" + m[0].toUpperCase());
  const parts = [...text.matchAll(/\b(?:sku|part (?:number|no\.?))\s*[:#]?\s+([A-Z0-9][A-Z0-9._-]{1,39})\b/gi)]
    .filter(m => /\d/.test(m[1])).map(m => "product:" + m[1].toUpperCase());
  return [...new Set([...codes, ...parts])].slice(0, 8);
}
function exactEndpoint(row: PublishedEdge, identifiers: readonly string[]) {
  return [row.subject, row.object].some(value => identifiers.some(id => value.toUpperCase() === id.toUpperCase()));
}

function access(context: KnowledgeContext) {
  const scopes = [
    "general",
    ...(context.modelId ? ["model:" + context.modelId] : []),
    ...(context.variantId ? ["variant:" + context.variantId] : []),
  ];
  const grants = [context.channel, ...(context.provider ? ["PROVIDER_CONTEXT"] : [])];
  const tenant = context.channel === "B2B_API" ? context.tenant ?? null : null;
  return Prisma.sql`a.status='PUBLISHED' AND a.author NOT LIKE 'policy:objective-conversion-%' AND a.author <> 'policy:loaded-path-v1' AND a.affirmed AND s.active
    AND a.scope IN (${Prisma.join(scopes)}) AND (s."organizationId" IS NULL OR s."organizationId"=${tenant})
    AND NOT (s."approvedUses" @> ARRAY['NONCOMMERCIAL_EVALUATION']::text[])
    AND NOT (a.uses @> ARRAY['NONCOMMERCIAL_EVALUATION']::text[])
    AND a.uses @> ARRAY[${Prisma.join(grants)}]::text[] AND s."approvedUses" @> ARRAY[${Prisma.join(grants)}]::text[]
    AND NOT EXISTS (SELECT 1 FROM "MechanicAssertion" n JOIN "MechanicKnowledgeSource" ns ON ns.id=n."sourceId"
      WHERE n.status='PUBLISHED' AND NOT n.affirmed AND ns.active AND n.subject=a.subject AND n.predicate=a.predicate AND n.object=a.object
      AND n.scope IN (${Prisma.join(scopes)}) AND (ns."organizationId" IS NULL OR ns."organizationId"=${tenant}))`;
}
const civilianEdition = Prisma.sql`(a.author='policy:civilian-principles-v1' AND s.code='scd-civilian-principles' AND s.revision='1' AND s."organizationId" IS NULL)`;
const workshopEdition = Prisma.sql`(a.author='policy:workshop-relationships-v1' AND s.code='scd-workshop-relationships' AND s.revision='1' AND s."organizationId" IS NULL)`;
const projection = Prisma.sql`a.id,a.subject,a.predicate,a.object,a.scope,a.statement,a.conditions,a."publishedAt",a.locator,s.name,s.url,s.license,s.code AS "sourceCode",s.revision,
  ${civilianEdition} AS "operatingPrinciple", ${workshopEdition} AS "workshopRelationship"`;
const civilianSearchIndex = JSON.stringify(civilianFacets.map(record => ({
  subject: "principle:" + record.subject,
  named: record.search.named,
  features: record.search.features,
  excluded: record.search.excluded,
})));

// Morphology may vary within a published facet. Keep all authored feature groups
// and the named component, preserve explicit exclusions, and require a unique hit.
function civilianSubject(inquiry: string, kind: ReturnType<typeof manualInquiryKind>) {
  const exact = operatingPrincipleSubject(inquiry);
  if (exact || !asksForManualExplanation(kind) ||
      /\b(?:not|never|except|neither|unlike|versus|vs|instead of|rather than)\b/i.test(inquiry)) {
    return Prisma.sql`${exact ?? ""}`;
  }
  const terms = inquiry.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const words = Prisma.sql`to_tsvector('english', ${terms})`;
  return Prisma.sql`(
    SELECT min(f.subject) FROM jsonb_to_recordset(${civilianSearchIndex}::jsonb)
      AS f(subject text, named jsonb, features jsonb, excluded jsonb)
    WHERE NOT EXISTS (
      SELECT FROM jsonb_array_elements(f.named || f.features) facet
      WHERE NOT EXISTS (
        SELECT FROM jsonb_array_elements_text(facet) term
        WHERE ${words} @@ phraseto_tsquery('english', term)
      )
    ) AND NOT EXISTS (
      SELECT FROM jsonb_array_elements_text(f.excluded) term
      WHERE strpos(${" " + terms + " "}, ' ' || term || ' ') > 0
    )
    HAVING count(*) = 1
  )`;
}

export async function searchPublished(inquiry: string, context: KnowledgeContext, diagnostic = false) {
  if (process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1") return [];
  const terms = searchExpression(inquiry, context);
  const exact = inquiryIdentifiers(inquiry);
  if (exact.length) {
    if (context.telemetry) context.telemetry.queries++;
    const ids = Prisma.join(exact.map(id=>id.toUpperCase()));
    return prisma.$queryRaw<PublishedEdge[]>`SELECT ${projection} FROM "MechanicAssertion" a JOIN "MechanicKnowledgeSource" s ON s.id=a."sourceId"
      WHERE ${access(context)} AND a.predicate IN (${Prisma.join(diagnostic ? [...generalUse,"CAN_CAUSE","CHECKED_BY","REQUIRES"] : generalUse)})
      AND (upper(a.subject) IN (${ids}) OR upper(a.object) IN (${ids})) ORDER BY a.id LIMIT 6`;
  }
  const kind = manualInquiryKind(inquiry);
  const comparison = kind === "WORKSHOP_COMPARISON" ? workshopComparisonSubject(inquiry)
    : diagnostic && matchedLoadedPath([inquiry]) ? voltageBalance : undefined;
  if (comparison) {
    if (context.telemetry) context.telemetry.queries++;
    return prisma.$queryRaw<PublishedEdge[]>`SELECT ${projection} FROM "MechanicAssertion" a JOIN "MechanicKnowledgeSource" s ON s.id=a."sourceId"
      WHERE ${access(context)} AND ${workshopEdition} AND a.predicate='DEPENDS_ON' AND a.subject=${comparison} LIMIT 1`;
  }
  if (!terms.length) return [];
  if (context.telemetry) context.telemetry.queries++;
  const expression = terms.join(" | ");
  const objectives = asksForManualExplanation(kind) || kind === "IDENTIFICATION"
    ? publishedObjectiveCandidates(inquiry, operatingPrincipleSubject(inquiry))
    : [];
  const covered = objectives.filter(objective => objective.complete).map(objective => objective.subject);
  const approved = covered.length
    ? Prisma.sql`((${civilianEdition} OR ${workshopEdition}) AND a.subject IN (${Prisma.join(covered)}))`
    : Prisma.sql`FALSE`;
  const matchesConcept = Prisma.sql`(${civilianEdition} AND a.subject=facets.subject)`;
  const theory = asksForManualExplanation(kind) ? workshopTheorySubject(inquiry) : undefined;
  const workshopMatch = Prisma.sql`(${workshopEdition} AND a.subject=${theory ?? ""})`;
  const rows = await prisma.$queryRaw<
    PublishedEdge[]
  >`SELECT ${projection}, cardinality(ARRAY(
      SELECT unnest(tsvector_to_array(doc.words))
      INTERSECT SELECT unnest(tsvector_to_array(to_tsvector('english', ${searchExpression(inquiry, {}).join(" ")})))
    )) AS "lexicalMatches"
    FROM "MechanicAssertion" a JOIN "MechanicKnowledgeSource" s ON s.id=a."sourceId"
    CROSS JOIN (SELECT ${civilianSubject(inquiry, kind)} AS subject) facets
    CROSS JOIN LATERAL (SELECT to_tsvector('english',a.subject || ' ' || a.object || ' ' || a.statement) AS words) doc
    CROSS JOIN to_tsquery('english',${expression}) q WHERE ${access(context)}
    AND a.predicate IN (${Prisma.join(diagnostic ? [...generalUse, "CAN_CAUSE", "CHECKED_BY", "REQUIRES"] : generalUse)})
    AND (a.author <> 'policy:workshop-relationships-v1' OR ${workshopMatch} OR ${approved})
    AND (a.author <> 'policy:civilian-principles-v1' OR ${matchesConcept} OR ${approved})
    AND (${matchesConcept} OR ${workshopMatch} OR ${approved} OR doc.words @@ q)
    ORDER BY CASE WHEN ${approved} THEN 1 ELSE 0 END DESC, ${matchesConcept} DESC NULLS LAST, ${workshopMatch} DESC, "lexicalMatches" DESC, ts_rank_cd(doc.words,q) DESC, a.id LIMIT 6`;
  if (!objectives.length) return rows;
  return rows.flatMap(row => {
    const objective = objectives.find(candidate => candidate.subject === row.subject);
    if (!objective) return [];
    if (!objective.complete || !(row.operatingPrinciple || row.workshopRelationship) ||
        !approvedObjectiveAssertion(row)) return [];
    return [{ ...row, groundedObjective: {
      assertionId: row.id, sourceRevision: row.revision, coveredResults: objective.coveredResults,
    } }];
  });
}

export async function adjacentPublished(
  subjects: string[],
  predicates: string[],
  context: KnowledgeContext,
  direction: "out" | "in" | "either" = "out",
) {
  if (process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1" || !subjects.length || !predicates.length) return [];
  if (context.telemetry) context.telemetry.queries++;
  const nodes=Prisma.join(subjects.slice(0,40));
  const endpoints=direction==="either"?Prisma.sql`(a.subject IN (${nodes}) OR a.object IN (${nodes}))`:
    Prisma.sql`${direction === "out" ? Prisma.sql`a.subject` : Prisma.sql`a.object`} IN (${nodes})`;
  return prisma.$queryRaw<
    PublishedEdge[]
  >`SELECT ${projection} FROM "MechanicAssertion" a JOIN "MechanicKnowledgeSource" s ON s.id=a."sourceId"
    WHERE ${access(context)} AND ${endpoints} AND a.predicate IN (${Prisma.join(predicates)})
    ORDER BY a.subject,a.predicate,a.id LIMIT 24`;
}

export async function lookupAgentKnowledge(inquiry: string, context: KnowledgeContext) {
  // User-provided references are not observations or search authority. Search the
  // actual question for a display passage, preserving ordinary multiple-choice handling.
  if (inquiry.length <= 500 && inquiry.startsWith("Reference:")) {
    const parsed = readInquiryMessage(inquiry);
    if (!parsed.choices) inquiry = parsed.stem;
  }
  // Disabled rollout preserves the previously shipped civilian manual paths only.
  if (process.env.MECHANIC_KNOWLEDGE_GRAPH !== "1") {
    if (context.channel === "B2B_API" && context.provider) return null;
    const legacy = findArmyManualPassage(inquiry);
    return legacy ? { ...legacy, groundedObjective: undefined, assertionId: null, assertionIds: [] as string[] } : null;
  }
  const kind = manualInquiryKind(inquiry);
  const identification = kind === "IDENTIFICATION";
  if (!kind && !context.provider) return null;
  const edges = await searchPublished(inquiry, context);
  const edge = edges.find((e) => {
    if ([e.statement, ...e.conditions].join(" ").length > 950) return false;
    if (identification) return e.operatingPrinciple === true;
    return e.workshopRelationship || e.operatingPrinciple || exactEndpoint(e, inquiryIdentifiers(inquiry)) || (e.lexicalMatches ?? 0) >= 2;
  });
  if (!edge) return null;
  const href = edge.locator.startsWith("https://") ? edge.locator : edge.url;
  const statement = (row: PublishedEdge) => [row.statement, ...row.conditions].join(" ");
  const cite = (row: PublishedEdge) => [row.name, row.revision, row.license, row.locator].join(" · ");
  const selected = [edge];
  if (context.provider && !edge.workshopRelationship && edge.object.startsWith("principle:")) {
    const adjacent = await adjacentPublished([edge.object], ["DEPENDS_ON", "PRODUCES"], context);
    const next = adjacent.find(
      (row) =>
        row.statement !== edge.statement &&
        statement(row).length + statement(edge).length < 940 &&
        cite(row).length + cite(edge).length < 480,
    );
    if (next) selected.push(next);
  }
  return {
    ...(edge.groundedObjective ? { groundedObjective: edge.groundedObjective } : {}),
    comparisonSubject: edge.workshopRelationship && kind === "WORKSHOP_COMPARISON" ? edge.subject : undefined,
    operatingPrinciple: edge.operatingPrinciple || (edge.workshopRelationship && asksForManualExplanation(kind)),
    assertionId: edge.id,
    assertionIds: selected.map((row) => row.id),
    heading: edge.subject.slice(edge.subject.indexOf(":") + 1).replaceAll("-", " "),
    text: selected.map(statement).join(" "),
    source: { label: selected.map(cite).join(" · "), href },
  };
}

export function publishedEdgePassage(edge: PublishedEdge) {
  return {
    ...(edge.groundedObjective ? { groundedObjective: edge.groundedObjective } : {}),
    sourceRevision: edge.revision,
    text: [edge.statement, ...edge.conditions].join(" "),
    relation: { subject: edge.subject, predicate: edge.predicate, object: edge.object },
    assertionIds: [edge.id],
    source: {
      label: [edge.name, edge.revision, edge.license, edge.locator].join(" · "),
      href: edge.locator.startsWith("https://") ? edge.locator : edge.url,
    },
  };
}

/** Only published, currently authorized assertions are eligible for provider context. */
export async function cognitivePassages(turns: readonly string[], context: KnowledgeContext) {
  const inquiry = turns.at(-1) ?? "";
  const observations = turns.slice(0, -1);
  const searchContext = { ...context, provider: true, observations };
  const edges = await searchPublished(inquiry, searchContext, true);
  const identifiers = inquiryIdentifiers(inquiry);
  const seen=new Set<string>();
  const select = (rows: PublishedEdge[]) => rows.flatMap(e => {
    if((!e.operatingPrinciple && !e.workshopRelationship && (e.lexicalMatches ?? 0)<2 && !exactEndpoint(e,identifiers)) || seen.has(e.statement))return [];
    if(context.channel==="CONSUMER_DISPLAY" && (e.predicate==="CHECKED_BY" || e.predicate==="REQUIRES"))return [];
    const text=[e.statement,...e.conditions].join(" ");
    if (text.length > 440) return [];
    seen.add(e.statement);
    return [publishedEdgePassage(e)];
  }).slice(0,2);
  let candidates = select(edges);
  // One additional authorized read for a known gap. Preserve exact binding on
  // VIN-free identifier queries and never turn a contradicted claim into evidence.
  if (!candidates.length && !identifiers.length && context.unresolvedObjective?.length) {
    const objective = context.unresolvedObjective.slice(0, 4).map(label => label.slice(0, 80)).join(" ");
    const terms = searchExpression(objective, {});
    if (terms.length >= 2 && !inquiryIdentifiers(objective).length) {
      candidates = select(await searchPublished(terms.join(" "), searchContext, true));
    }
  }
  const cause=candidates.find(c=>c.relation.predicate==="CAN_CAUSE" && c.relation.subject.startsWith("failure:"));
  if(!cause||context.channel!=="B2B_API")return candidates;
  // A published cause can lead to one authorized distinguishing test or conditional repair.
  const related=await adjacentPublished([cause.relation.subject],["CHECKED_BY","REPAIR_AFTER"],{...context,provider:true},"either");
  const next=related.find(e=>(e.predicate==="CHECKED_BY"?e.subject:e.object)===cause.relation.subject && [e.statement,...e.conditions].join(" ").length<=320 && !seen.has(e.statement));
  return next?[cause,publishedEdgePassage(next)]:candidates;
}
