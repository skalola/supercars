import type { VinIdentityProvider, VinProviderDecodeResult } from "../domain/contracts";

export function createBoundedVinProviderCache<ProviderRecord>({
  provider,
  ttlMs,
  maxEntries,
  now = () => Date.now(),
}: {
  provider: VinIdentityProvider<ProviderRecord>;
  ttlMs: number;
  maxEntries: number;
  now?: () => number;
}): VinIdentityProvider<ProviderRecord> {
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) throw new Error("VIN cache TTL must be positive.");
  if (!Number.isInteger(maxEntries) || maxEntries < 1) throw new Error("VIN cache size must be a positive integer.");
  const cache = new Map<string, { expiresAt: number; value: VinProviderDecodeResult<ProviderRecord> }>();
  const pending = new Map<string, Promise<VinProviderDecodeResult<ProviderRecord>>>();

  return {
    async decode(vin) {
      const key = vin.trim().toUpperCase();
      const cached = cache.get(key);
      if (cached && cached.expiresAt > now()) return cached.value;
      if (cached) cache.delete(key);
      const existing = pending.get(key);
      if (existing) return existing;

      const request = provider.decode(key).then((value) => {
        if (value.ok || value.reason !== "UNAVAILABLE") {
          cache.set(key, { expiresAt: now() + ttlMs, value });
          while (cache.size > maxEntries) {
            const oldest = cache.keys().next().value;
            if (oldest === undefined) break;
            cache.delete(oldest);
          }
        }
        return value;
      }).finally(() => pending.delete(key));
      pending.set(key, request);
      return request;
    },
  };
}
