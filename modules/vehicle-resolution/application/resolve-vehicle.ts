import {
  VEHICLE_RESOLUTION_CONTRACT_VERSION,
  type CatalogVehicleCandidate,
  type VehicleCatalogResolver,
  type VehicleResolution,
  type VehicleResolutionCandidate,
  type VehicleResolutionRequest,
  type VinIdentityProvider,
} from "../domain/contracts";

export type VehicleResolutionResult<ProviderRecord = unknown> = {
  resolution: VehicleResolution;
  providerRecord: ProviderRecord | null;
};

export async function resolveVehicle<ProviderRecord = unknown>({
  request,
  catalog,
  vinProvider,
}: {
  request: VehicleResolutionRequest;
  catalog: VehicleCatalogResolver;
  vinProvider?: VinIdentityProvider<ProviderRecord>;
}): Promise<VehicleResolutionResult<ProviderRecord>> {
  if (request.mode === "MODEL") {
    const make = request.make.trim();
    const model = request.model.trim();
    const unresolvedAttributes = [
      ...(request.year === undefined ? ["year"] : []),
      ...(!request.variant?.trim() ? ["variant"] : []),
    ];
    if (!make || !model) {
      return result<ProviderRecord>("MODEL", "INSUFFICIENT_DATA", null, [], ["make", "model"], [], null);
    }
    const candidates = await resolveCatalogCandidates({
      catalog,
      make,
      model,
      year: request.year ?? null,
      variant: request.variant?.trim() || null,
    });
    return candidateResult<ProviderRecord>("MODEL", null, candidates, unresolvedAttributes, [catalog.evidence], null);
  }

  const vin = request.vin.trim().toUpperCase();
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
    return result<ProviderRecord>("VIN", "INSUFFICIENT_DATA", vin || null, [], ["validVin"], [], null);
  }
  if (!vinProvider) {
    return result<ProviderRecord>("VIN", "PROVIDER_UNAVAILABLE", vin, [], [], [], null);
  }

  const decoded = await vinProvider.decode(vin);
  if (!decoded.ok) {
    const status = decoded.reason === "UNAVAILABLE" ? "PROVIDER_UNAVAILABLE" : "UNSUPPORTED";
    return result<ProviderRecord>("VIN", status, vin, [], [], [], null);
  }

  const candidates = await resolveCatalogCandidates({
    catalog,
    make: decoded.identity.make,
    model: decoded.identity.model,
    year: decoded.identity.year,
    variant: decoded.identity.variant,
  });
  const unresolved = decoded.identity.variant ? [] : ["variant"];
  const resolved = candidateResult(
    "VIN",
    vin,
    candidates,
    unresolved,
    [decoded.evidence, catalog.evidence],
    decoded.record,
  );
  if (resolved.resolution.candidate && decoded.identity.factoryAttributes) resolved.resolution.factoryAttributes = decoded.identity.factoryAttributes;
  return resolved;
}

async function resolveCatalogCandidates({
  catalog,
  make,
  model,
  year,
  variant,
}: {
  catalog: VehicleCatalogResolver;
  make: string;
  model: string;
  year: number | null;
  variant: string | null;
}) {
  const candidates = await catalog.findCandidates(make, model);
  return rankCandidates(candidates, make, model).map((candidate) => ({
    ...candidate,
    year,
    variant,
  }));
}

export function rankCandidates(
  candidates: ReadonlyArray<CatalogVehicleCandidate>,
  requestedMake: string,
  requestedModel: string,
): VehicleResolutionCandidate[] {
  const make = normalizeVehicleIdentity(requestedMake);
  const model = normalizeVehicleIdentity(requestedModel);
  return candidates
    .map((candidate): VehicleResolutionCandidate | null => {
      if (normalizeVehicleIdentity(candidate.makeName) !== make) return null;
      const normalizedCandidate = normalizeVehicleIdentity(candidate.modelName);
      const match = candidate.modelName.trim().toLowerCase() === requestedModel.trim().toLowerCase()
        ? "EXACT"
        : normalizedCandidate === model
          ? "NORMALIZED_EXACT"
          : normalizedCandidate.includes(model) || model.includes(normalizedCandidate)
            ? "PARTIAL"
            : null;
      return match ? { ...candidate, year: null, variant: null, match } : null;
    })
    .filter((candidate): candidate is VehicleResolutionCandidate => candidate !== null)
    .sort((left, right) => matchRank(left.match) - matchRank(right.match)
      || left.modelName.localeCompare(right.modelName));
}

export function normalizeVehicleIdentity(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(spider|spyder|coupe|convertible|roadster|sedan|awd|rwd|fwd)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function candidateResult<ProviderRecord>(
  mode: VehicleResolutionRequest["mode"],
  vin: string | null,
  candidates: VehicleResolutionCandidate[],
  unresolvedAttributes: string[],
  evidence: VehicleResolution["evidence"],
  providerRecord: ProviderRecord | null,
): VehicleResolutionResult<ProviderRecord> {
  if (candidates.length === 0) {
    return result(mode, "UNSUPPORTED", vin, [], unresolvedAttributes, evidence, providerRecord);
  }
  const bestRank = matchRank(candidates[0].match);
  const best = candidates.filter((candidate) => matchRank(candidate.match) === bestRank);
  if (best.length !== 1) {
    return result(mode, "AMBIGUOUS", vin, best, unresolvedAttributes, evidence, providerRecord);
  }
  return {
    resolution: {
      contractVersion: VEHICLE_RESOLUTION_CONTRACT_VERSION,
      mode,
      status: "RESOLVED",
      vin,
      candidate: best[0],
      candidates: best,
      unresolvedAttributes,
      evidence,
    },
    providerRecord,
  };
}

function result<ProviderRecord>(
  mode: VehicleResolutionRequest["mode"],
  status: VehicleResolution["status"],
  vin: string | null,
  candidates: VehicleResolutionCandidate[],
  unresolvedAttributes: string[],
  evidence: VehicleResolution["evidence"],
  providerRecord: ProviderRecord | null,
): VehicleResolutionResult<ProviderRecord> {
  return {
    resolution: {
      contractVersion: VEHICLE_RESOLUTION_CONTRACT_VERSION,
      mode,
      status,
      vin,
      candidate: null,
      candidates,
      unresolvedAttributes,
      evidence,
    },
    providerRecord,
  };
}

function matchRank(match: VehicleResolutionCandidate["match"]) {
  return match === "EXACT" ? 0 : match === "NORMALIZED_EXACT" ? 1 : 2;
}
