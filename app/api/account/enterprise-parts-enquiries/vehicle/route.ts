import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { enforceActionRateLimit, isActionRateLimitError } from "@/lib/security/action-rate-limit";
import { vinClaimSchema } from "@/lib/validation/transaction-inputs";
import { nhtsaVinIdentityProvider } from "@/lib/vehicles/vehicle-resolution-adapters";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to look up a VIN." }, { status: 401, headers });
  const body = await request.text();
  if (body.length > 256) return NextResponse.json({ error: "Enter a valid 17-character VIN." }, { status: 400, headers });
  const parsed = vinClaimSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid 17-character VIN." }, { status: 400, headers });

  try {
    await enforceActionRateLimit({ actorId: session.user.id, action: "assistant_vin_lookup", limit: 20, windowMs: 3_600_000 });
    const result = await nhtsaVinIdentityProvider.decode(parsed.data);
    if (result.ok) {
      return NextResponse.json({ make: result.identity.make, model: result.identity.model, year: result.identity.year, variant: result.identity.variant }, { headers });
    }
    const unavailable = result.reason === "UNAVAILABLE";
    const message = unavailable ? "VIN lookup is temporarily unavailable."
      : result.reason === "INVALID" ? "The VIN decoder could not confirm a complete make, model and year." : "The VIN decoder could not find this vehicle.";
    return NextResponse.json({ error: message }, { status: unavailable ? 503 : 422, headers });
  } catch (error) {
    if (isActionRateLimitError(error)) return NextResponse.json({ error: error.message }, { status: 429, headers });
    throw error;
  }
}
