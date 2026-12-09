import { auth } from "@/auth";
import {
  getUserFulfillmentSummary,
  getUserFulfillmentTransactionCount,
  getUserFulfillmentTransactions,
  USER_FULFILLMENT_PAGE_SIZE,
  type UserFulfillmentCategory,
} from "@/lib/fulfillment/service";
import { TransactionCenterClient, type TransactionCenterItem } from "@/components/transactions/TransactionCenterClient";
import { AdminPagination, parseAdminPage } from "@/components/admin/AdminPagination";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const transactionCategories = new Set<UserFulfillmentCategory>([
  "ALL",
  "BUYING",
  "SELLING",
  "SERVICE_BOOKINGS",
  "INSURANCE_REQUESTS",
  "TRANSPORT_REQUESTS",
]);
const emptyTotals = { total: 0, active: 0, attention: 0, captured: 0 };

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams?: Promise<{ page?: string | string[]; tab?: string; q?: string }>;
}) {
  const session = await auth();
  const userId = session?.user?.id;
  const params = await searchParams;
  const requestedPage = parseAdminPage(params?.page);
  const category = transactionCategories.has(params?.tab as UserFulfillmentCategory)
    ? params?.tab as UserFulfillmentCategory
    : "ALL";
  const showParts = params?.tab === "PARTS";
  const activeTab = showParts ? "PARTS" : category;
  const search = params?.q?.trim() || undefined;
  const filters = { category, search };
  const ownedPartOrders = userId ? { OR: [{ buyerId: userId }, { sellerId: userId }] } : null;
  const matchingPartOrders: Prisma.UserPartOrderWhereInput | null = ownedPartOrders && showParts && search
    ? { ...ownedPartOrders, listing: { title: { contains: search, mode: "insensitive" } } }
    : ownedPartOrders;

  const [requestSummary, partSummary, searchedTransactionCount] = await Promise.all([
    userId ? getUserFulfillmentSummary(userId) : {
      ...emptyTotals,
      tabCounts: { ALL: 0, BUYING: 0, SELLING: 0, SERVICE_BOOKINGS: 0, INSURANCE_REQUESTS: 0, TRANSPORT_REQUESTS: 0 },
    },
    getPartOrderTotals(ownedPartOrders, showParts),
    userId && search
      ? showParts && matchingPartOrders
        ? prisma.userPartOrder.count({ where: matchingPartOrders })
        : getUserFulfillmentTransactionCount(userId, filters)
      : null,
  ]);
  const totalTransactions = searchedTransactionCount ?? (showParts ? partSummary.total : requestSummary.tabCounts[category]);
  const totalPages = Math.max(1, Math.ceil(totalTransactions / USER_FULFILLMENT_PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const rawTransactions = userId && !showParts ? await getUserFulfillmentTransactions(userId, filters, page) : [];
  const partOrders = showParts && matchingPartOrders
    ? await prisma.userPartOrder.findMany({
        where: matchingPartOrders,
        select: {
          id: true,
          buyerId: true,
          status: true,
          totalAmountCents: true,
          listing: { select: { title: true } },
          buyer: { select: { name: true, username: true } },
          seller: { select: { name: true, username: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * USER_FULFILLMENT_PAGE_SIZE,
        take: USER_FULFILLMENT_PAGE_SIZE,
      })
    : [];

  const items: TransactionCenterItem[] = rawTransactions.map((tx) => {
    const isOwnerView = Boolean(
      userId && (tx.vehicle?.ownerId === userId || tx.listing?.sellerId === userId)
    );

    return {
      id: tx.id,
      publicTransactionToken: tx.publicTransactionToken,
      requestType: tx.requestType,
      status: tx.status,
      paymentStatus: tx.paymentStatus,
      expectedPlatformFee: tx.expectedPlatformFee,
      expectedPartnerCommission: tx.expectedPartnerCommission,
      collectedAmount: tx.collectedAmount,
      createdAt: tx.createdAt,
      updatedAt: tx.updatedAt,
      isOwnerView,
      vehicle: tx.vehicle
        ? {
            id: tx.vehicle.id,
            year: tx.vehicle.year,
            make: tx.vehicle.model.make.name,
            model: tx.vehicle.model.name,
            trim: tx.vehicle.trim,
            vin: tx.vehicle.vin,
            image: tx.vehicle.photos[0]?.filePath || null,
          }
        : null,
      parties: tx.parties.map((p) => ({
        id: p.id,
        partyType: p.partyType,
        name: p.name,
        email: p.email,
        companyName: p.companyName,
        roleDescription: p.roleDescription,
      })),
      depositIntents: tx.depositIntents.map((d) => ({
        id: d.id,
        amount: d.amount,
        currency: d.currency,
        status: d.status,
      })),
      events: tx.events.map((e) => ({
        id: e.id,
        createdAt: e.createdAt,
        newStatus: e.newStatus,
        note: e.note,
      })),
    };
  });

  return (
    <main className="garage-page-shell transaction-page-shell">
      <header className="garage-page-header transaction-center-header">
        <div>
          <h1>Your SUPERCAR DASH Transactions</h1>
          <p>Marketplace orders, vehicle purchases, service bookings, insurance quotes, and transport requests.</p>
        </div>
        {!userId && (
          <Link href="/login" className="garage-primary-button">
            Sign in
          </Link>
        )}
      </header>

      <TransactionCenterClient
        transactions={items}
        activeTab={activeTab}
        searchQuery={search || ""}
        summary={{ ...(showParts ? partSummary : requestSummary), tabCounts: { ...requestSummary.tabCounts, PARTS: partSummary.total } }}
      >
        {showParts && (
          <section className="transaction-part-orders" aria-labelledby="part-order-history-title">
            <h2 id="part-order-history-title">Part Transactions</h2>
            {partOrders.length ? (
              <div className="transaction-part-order-list">
                {partOrders.map((order) => {
                  const isBuyer = order.buyerId === userId;
                  const counterpart = isBuyer ? order.seller : order.buyer;
                  return (
                    <Link key={order.id} href={`/parts/orders/${order.id}`}>
                      <span>{isBuyer ? "Purchased" : "Sold"}</span>
                      <strong>{order.listing.title}</strong>
                      <small>{counterpart.name || counterpart.username || "SUPERCAR DASH member"}</small>
                      <em>{formatPartOrderCents(order.totalAmountCents)}</em>
                      <b data-status={order.status}>{order.status.replaceAll("_", " ")}</b>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p>{!userId ? "Sign in to view your parts orders." : search ? "No matching parts orders." : "Your marketplace purchases and sales will appear here."}</p>
            )}
          </section>
        )}
      </TransactionCenterClient>
      <AdminPagination
        pathname="/transactions"
        page={page}
        totalPages={totalPages}
        preserveParams={{ tab: activeTab, q: search }}
        ariaLabel="Transaction pages"
      />
    </main>
  );
}

async function getPartOrderTotals(where: Prisma.UserPartOrderWhereInput | null, includeSummary: boolean) {
  if (!where) return emptyTotals;
  if (!includeSummary) return { ...emptyTotals, total: await prisma.userPartOrder.count({ where }) };

  const groups = await prisma.userPartOrder.groupBy({
    by: ["status"],
    where,
    _count: { _all: true },
    _sum: { totalAmountCents: true },
  });

  let total = 0;
  let active = 0;
  let attention = 0;
  let capturedCents = 0;
  for (const { status, _count, _sum } of groups) {
    total += _count._all;
    if (["CHECKOUT_PENDING", "PAID", "FULFILLED"].includes(status)) active += _count._all;
    if (["REFUND_PENDING", "DISPUTED"].includes(status)) attention += _count._all;
    if (["PAID", "FULFILLED", "COMPLETED"].includes(status)) capturedCents += _sum.totalAmountCents ?? 0;
  }
  return { total, active, attention, captured: capturedCents / 100 };
}

function formatPartOrderCents(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);
}
