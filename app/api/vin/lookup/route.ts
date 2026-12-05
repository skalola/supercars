import { NextResponse } from "next/server";
import {
  enforceActionRateLimit,
  hashRateLimitIdentifier,
  isActionRateLimitError,
} from "@/lib/security/action-rate-limit";
import { vinClaimSchema } from "@/lib/validation/transaction-inputs";
import { getMakerSiteConfig, getMakerSlugFromHostname } from "@/lib/maker-sites/config";
import { lookupOrCreatePublicVehicle, lookupPublicVinIdentity } from "@/lib/vehicles/public-vin-lookup";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsedVin = vinClaimSchema.safeParse(body?.vin);
    if (!parsedVin.success) {
      return NextResponse.json({ error: "Enter a valid 17-character VIN." }, { status: 400 });
    }

    const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";
    await enforceActionRateLimit({
      actorId: hashRateLimitIdentifier(`${forwardedFor}|${userAgent}`),
      action: "public_vin_lookup",
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });

    if (body?.identityOnly === true) {
      const identity = await lookupPublicVinIdentity(parsedVin.data, body.includeFactoryConfiguration === true);
      const headers = { "Cache-Control": "private, no-store" };
      if (!identity.ok) return NextResponse.json({ error: identity.error }, { status: identity.status, headers });
      const makeSlug = getMakerSlugFromHostname(request.headers.get("host") ?? "");
      if (makeSlug && (!("makeSlug" in identity) || identity.makeSlug !== makeSlug)) {
        const make = getMakerSiteConfig(makeSlug)?.displayName ?? "this make";
        return NextResponse.json({ error: `This VIN could not be matched to a ${make} catalog model. Choose a model instead.` }, { status: 422, headers });
      }
      const { ok, ...fields } = identity;
      return NextResponse.json({ ...fields, ok }, { headers });
    }

    const result = await lookupOrCreatePublicVehicle(parsedVin.data);
    if (result.ok) {
      return NextResponse.json(result, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const status = result.reason === "upstream_error" ? 502 : result.reason === "model_not_found" ? 422 : 404;
    return NextResponse.json({ error: result.message, reason: result.reason }, { status });
  } catch (error) {
    if (isActionRateLimitError(error)) {
      return NextResponse.json({ error: error.message }, { status: 429 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    console.error("Public VIN lookup error:", error);
    return NextResponse.json({ error: "VIN lookup failed. Try again." }, { status: 500 });
  }
}
