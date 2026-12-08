# Sprint 3 caching and infrastructure audit

## Parts discovery

- The universal vehicle-parts service remains the single offer-discovery implementation. The Ferrari compatibility wrapper and legacy URL now read the same cache-only service rather than maintaining a second refresh path.
- Public GET requests never call suppliers. Empty GET results receive a five-minute shared negative-cache window instead of repeatedly reaching Neon.
- Discovery POST requests validate same-origin input and return cached state immediately. Due work continues with Next.js `after`, without client polling.
- Refresh claims use one conditional database update. A forced refresh can claim an idle or expired lock, but cannot bypass a live `RUNNING` lock.
- Successful, failed, zero-result, exhausted, and low-confidence searches all have bounded cache windows. A crashed running job can be recovered after two minutes.
- Successful refreshes invalidate the targeted `part-offers` data tag. Catalog taxonomy remains independent and is not broadly flushed.
- eBay attribution, provider ordering, direct-supplier precedence, persisted offer quality rules, and five-offer visible pagination are unchanged. The full-detail query loads only the selected visible context IDs; the earlier bounded candidate query contains only ranking metadata.

## Market intelligence

- Public model and VIN pages read `MarketModelSummary` with one indexed lookup.
- A missing summary row returns a cached empty summary. It no longer runs sales and snapshot aggregation queries in page traffic.
- `refreshedAt` and an explicit 24-hour stale indicator are included in the summary contract.
- Summary generation remains the bounded `refresh-market-summaries` operation and is independent of inventory crawling and public requests.

## Cache isolation

- Manufacturer and model arguments are part of every `unstable_cache` invocation key, so one subdomain cannot reuse another manufacturer's catalog result.
- Public catalog and offer GET responses contain public data only. Vehicle-specific recommendation requests and discovery mutations remain `private, no-store`.
- Production session, cookie, authentication, Stripe, and eBay contracts were not changed.

## Representative cost changes

| Flow | Before | After |
| --- | --- | --- |
| Missing market summary cache fill | 1 summary lookup + 2 raw aggregations | 1 summary lookup |
| Legacy offer GET with empty cache | Cache reads plus synchronous supplier waterfall | Cache reads only |
| Concurrent discovery requests | Forced claims could each start a supplier waterfall | One supplier waterfall; other requests reuse cached state |
| Empty public offer GETs | Uncached at the CDN | Shared negative result for 5 minutes |
| Successful supplier refresh | Model-page offers could remain cached for 1 hour | Targeted `part-offers` invalidation |

No new database, cache service, queue, dependency, scheduled poll, or infrastructure credential was introduced. Prisma continues to use one module-level client and the existing `DATABASE_URL`; production pooling remains controlled by the deployed Neon connection string rather than hard-coded application settings.

Vercel invocation and duration totals must be observed in the existing Vercel dashboard during the same representative window as `db:usage-snapshot`/`db:usage-compare`. Automating that read would require a new provider credential and was deliberately not added.
