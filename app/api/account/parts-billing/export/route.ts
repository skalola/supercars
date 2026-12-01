import { auth } from "@/auth";
import { downloadPartsBillingCsv, getPartsBillingMembership } from "@/lib/enterprise/parts-billing";
import { partsBillingMonth } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Sign in to export your billing activity." }, { status: 401, headers });
  const params = new URL(request.url).searchParams;
  const organizationId = params.get("organizationId");
  const month = partsBillingMonth(params.get("month"));
  if (!organizationId || organizationId.length > 120 || !month) {
    return Response.json({ error: "Choose an organization and a valid billing month." }, { status: 400, headers });
  }
  if (!await getPartsBillingMembership(session.user.id, organizationId)) {
    return Response.json({ error: "Organization unavailable." }, { status: 404, headers });
  }
  const csv = await downloadPartsBillingCsv(organizationId, month);
  if (csv === null) return Response.json({ error: "This month exceeds the 10,000-row export limit." }, { status: 422, headers });
  return new Response(csv, {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="parts-inquiries-${month}.csv"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
