export type VinDecodeRecord = Record<string, string | null | undefined>;

export type VinDecodeResult =
  | { ok: true; record: VinDecodeRecord }
  | { ok: false; reason: "upstream_error"; status: number }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "invalid_response" };

type FetchVin = typeof fetch;

export async function decodeVinWithNhtsa(
  vin: string,
  fetchVin: FetchVin = fetch,
): Promise<VinDecodeResult> {
  const response = await fetchVin(
    `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`,
    { cache: "no-store" },
  );

  if (!response.ok) {
    return { ok: false, reason: "upstream_error", status: response.status };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, reason: "invalid_response" };
  }

  if (!isObject(payload) || !Array.isArray(payload.Results)) {
    return { ok: false, reason: "invalid_response" };
  }

  const record = payload.Results[0];
  if (record === undefined) {
    return { ok: false, reason: "not_found" };
  }
  if (!isVinDecodeRecord(record)) {
    return { ok: false, reason: "invalid_response" };
  }

  return { ok: true, record };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVinDecodeRecord(value: unknown): value is VinDecodeRecord {
  return isObject(value) && Object.values(value).every(
    (field) => typeof field === "string" || field === null || field === undefined,
  );
}
