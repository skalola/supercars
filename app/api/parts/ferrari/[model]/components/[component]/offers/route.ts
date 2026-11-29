import { NextRequest, NextResponse } from "next/server";
import { getFerrariComponentOffers } from "@/lib/parts/ferrari-component-service";

type RouteParams = { params: Promise<{ model: string; component: string }> };

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { model, component } = await params;
  const yearValue = Number.parseInt(request.nextUrl.searchParams.get("year") || "", 10);
  const year = Number.isFinite(yearValue) && yearValue >= 1947 && yearValue <= new Date().getFullYear() + 2 ? yearValue : null;
  const categorySlug = clean(request.nextUrl.searchParams.get("category"));
  try {
    const result = await getFerrariComponentOffers({
      modelSlug: model.slice(0, 100),
      componentSlug: component.slice(0, 100),
      categorySlug,
      year,
      cacheOnly: true,
    });
    if (!result) return NextResponse.json({ error: "Ferrari component mapping not found." }, { status: 404 });
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": result.offers.length > 0
          ? "public, s-maxage=300, stale-while-revalidate=43200"
          : "public, s-maxage=300, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("Ferrari component offer search failed", error);
    return NextResponse.json({ error: "Live offers are temporarily unavailable." }, { status: 502 });
  }
}

function clean(value: string | null) {
  const cleaned = value?.trim();
  return cleaned ? cleaned.slice(0, 100) : undefined;
}
