import { currentConfiguration } from "../../../scripts/vehicle-configuration/configuration.mjs";
import type { FastenerQuestion } from "./verified-fastener-specification";

type Journal = Parameters<typeof currentConfiguration>[0];
type InstalledComponent = {
  id: string;
  slot: string | null;
  status: string;
  part?: { catalogId?: string | null };
  componentTypeId?: string | null;
  modification?: string;
  unresolvedAttributes?: readonly string[];
  evidence: readonly { type: string; id: string }[];
};
type VehicleIdentity = Pick<FastenerQuestion["vehicle"], "makeId" | "modelId" | "year" | "productionDate"> & {
  vehicleId: string;
  reviewed: boolean;
  evidenceId: string;
};

type InstalledQuestion = NonNullable<FastenerQuestion["installed"]>;
type ReviewedFastener = Pick<Required<InstalledQuestion>, "fastenerId" | "configuration" | "fastenerCondition"> &
  Pick<FastenerQuestion["vehicle"], "engineId" | "transmissionId" | "axleId" | "brakePackageId"> & {
    vehicleId: string;
    vehicleRevision: number;
    installationId: string;
    componentId: string;
    slot: string;
    installedPartId: string;
    installationEvidenceId: string;
    evidenceId: string;
    reviewed: boolean;
  };

type BindingResult =
  | { status: "BOUND"; question: FastenerQuestion; installationId: string; evidenceIds: string[] }
  | { status: "WITHHELD"; reason: "CONFIGURATION_REVISION_MISMATCH" | "IDENTITY_UNSUPPORTED" |
      "INSTALLED_COMPONENT_UNCONFIRMED" | "FASTENER_EVIDENCE_UNCONFIRMED" };

const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

/** Bind trusted reviewed records. A VIN profile or a historical installation cannot establish the current fastener. */
export function bindFastenerConfiguration({
  journal, expectedRevision, identity, target, reviews,
}: {
  journal: Journal;
  expectedRevision: number;
  identity: VehicleIdentity;
  target: { componentId: string; slot: string; fastenerId: string };
  reviews: readonly ReviewedFastener[];
}): BindingResult {
  if (journal?.version !== 1 || !Array.isArray(journal.revisions) ||
      !Number.isSafeInteger(expectedRevision) || expectedRevision < 1 ||
      journal.revisions.at(-1)?.number !== expectedRevision) {
    return { status: "WITHHELD", reason: "CONFIGURATION_REVISION_MISMATCH" };
  }
  const { vehicleId, revision, factory, installed } = currentConfiguration(journal);
  if (identity.reviewed !== true || !text(vehicleId) || identity.vehicleId !== vehicleId ||
      !text(identity.evidenceId) || !text(identity.makeId) || !text(identity.modelId) ||
      !Number.isSafeInteger(identity.year) || identity.year! < 1 ||
      factory?.modelId !== identity.modelId || factory.year !== identity.year) {
    return { status: "WITHHELD", reason: "IDENTITY_UNSUPPORTED" };
  }
  if (![target.componentId, target.slot, target.fastenerId].every(text)) {
    return { status: "WITHHELD", reason: "INSTALLED_COMPONENT_UNCONFIRMED" };
  }
  const matches = (installed as InstalledComponent[]).filter(part => part.slot === target.slot);
  const [part] = matches;
  if (matches.length !== 1 || part.status !== "REVIEWED" || part.unresolvedAttributes?.length ||
      !text(part.id) || !text(part.part?.catalogId) || part.componentTypeId !== target.componentId) {
    return { status: "WITHHELD", reason: "INSTALLED_COMPONENT_UNCONFIRMED" };
  }
  const applicable = reviews.filter(review => review.vehicleId === vehicleId && review.vehicleRevision === revision &&
    review.slot === target.slot && review.fastenerId === target.fastenerId);
  const [review] = applicable;
  if (applicable.length !== 1 || review.reviewed !== true ||
      review.installationId !== part.id || review.installedPartId !== part.part.catalogId ||
      review.componentId !== part.componentTypeId ||
      !["FACTORY", "MODIFIED"].includes(review.configuration) || (part.modification && review.configuration === "FACTORY") ||
      !["NEW", "REUSED"].includes(review.fastenerCondition) || !text(review.evidenceId) || !text(review.installationEvidenceId) ||
      !Array.isArray(part.evidence) || !part.evidence.some(entry => entry.type === "INSTALLATION_REVIEW" && entry.id === review.installationEvidenceId)) {
    return { status: "WITHHELD", reason: "FASTENER_EVIDENCE_UNCONFIRMED" };
  }
  const { makeId, modelId, year, productionDate } = identity;
  const { engineId, transmissionId, axleId, brakePackageId, fastenerId, configuration, fastenerCondition } = review;
  return {
    status: "BOUND", installationId: part.id,
    question: {
      vehicle: { revision, makeId, modelId, year, productionDate, engineId, transmissionId, axleId, brakePackageId },
      installed: { verified: true, vehicleRevision: revision, componentId: target.componentId, componentPosition: target.slot,
        fastenerId, installedPartId: review.installedPartId, configuration, fastenerCondition },
    },
    evidenceIds: [...new Set([identity.evidenceId, review.installationEvidenceId, review.evidenceId])],
  };
}
