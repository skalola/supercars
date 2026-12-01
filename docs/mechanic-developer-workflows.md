# Mechanic developer workflows

The developer portal offers [Parts Maker and Service Shop](https://developers.supercardash.com/workflows) through the shared site header, footer, and developer navigation. Shop previews use fixed synthetic examples and the same evaluation policy as the existing intelligence API. The portal does not pass case details to an LLM for these previews.

| Workspace | Sandbox workflow | Company and API handoff |
| --- | --- | --- |
| Parts Maker | Open the Parts Assistant and issue a scoped test key for the synthetic Ferrari parts catalog. | Upload a private catalog revision with application evidence, exclusions, and inventory. After rights and scope review, use the existing Parts Inquiries API and retailer server example. |
| Service Shop | Compare a recorded service with incomplete history. Issue a separate maintenance-only sandbox key from the developer console. | Call the versioned intelligence endpoint with `product: SERVICE` and authorized service records. Render the disposition, evidence, and missing fields in the shop workflow. |

## Service Shop sandbox

The sandbox key allows `maintenance:read` on the documented Ferrari F430 and Acura NSX fixtures. The personal workspace receives a test entitlement for `maintenance.evaluate` with a five-request hourly allowance. The key expires after seven days, is shown only when issued, and can be revoked from the console. This operation does not grant mechanic diagnosis, parts execution, live access, or a billing agreement.

A shop can rehearse from its server using the existing `POST /api/v1/intelligence/evaluate` contract.

```sh
node examples/service-shop-embed/evaluate.mjs recorded
node examples/service-shop-embed/evaluate.mjs unknown
```

Load `SUPERCARDASH_SERVICE_API_KEY` from the server’s secret store first. The samples use synthetic intervals. Keep credentials outside the browser and preserve missing evidence and abstentions in any embedded view. [Service API guide](https://developers.supercardash.com/api#service-shop)

## Paid tiers and controls

Professional is the proposed team workspace. Business adds production API access, integrations, and usage controls. Manufacturer Enterprise is the white-label agreement tier. These offers have no new Stripe or live entitlement mapping.

The existing API enforces tenant-scoped credentials, entitlements, and request quotas. Production plan activation still requires signed terms, authorized customer data, independently accepted results, a reconciled shadow statement, atomic spend enforcement, and verified invoice posting. See the [first paid cycle runbook](parts-first-paid-cycle.md). Diagnostics remain governed by the independently reviewed mechanic coverage gate.
