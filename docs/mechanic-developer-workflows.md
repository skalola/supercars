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

## Service shop engineering rehearsal

On an enabled non-production instance, a shop server can submit measurements to `POST /api/v1/intelligence/evaluate`. Send a test bearer credential with `mechanic:read`, a `mechanic.engineering.review` test entitlement and quota policy, and an allowed manufacturer. This requires separate provisioning from the self-service maintenance key. The deployment uses the existing `MECHANIC_PROVIDER_EVALUATION_ENABLED=true` pilot switch.

```json
{
  "product": "MECHANIC",
  "vehicle": { "mode": "MODEL", "make": "Ferrari", "model": "F430", "year": 2008 },
  "input": {
    "mode": "ENGINEERING_INQUIRY",
    "inquiry": "A heater has 3 ohms across 12 V. What current is expected?"
  }
}
```

Render `data.result.answer` and `data.result.explanation` when the disposition is `ANSWERED`. This example returns `4 A`. For a remeasurement, resend the original inquiry and add `input.followUp` with “On the same load with the same voltage, its resistance is now 6 ohms.” The result is `2 A`. Each string is limited to 500 characters. The server keeps no inquiry conversation for this operation. An unsupported relationship returns `ABSTAIN` and a null answer. An engineering answer describes the supplied conditions and cannot authorize a repair.

A shop can supply a single-line criterion or channel mapping in the optional `input.reference` field (up to 500 characters). Keep observations and the question in `input.inquiry`. For example, send `"reference": "For this vehicle, channels ECT_A and ECT_B both use the same coolant temperature sensor."` with `"inquiry": "ECT_A and ECT_B agree. Does that independently verify coolant temperature?"`. This returns the shared-sensor finding and source links for the general principle. The channel mapping comes from the caller. The owner assistant accepts the same reference on a first line starting with `Reference:` followed by the inquiry on the next line.

For a multiple-choice rehearsal, put the inquiry first, list four options on separate lines labeled A) through D), and finish with “Select one option.” A unique supported choice adds `data.result.examChoice` (A through D). The answer and explanation still contain the engineering finding. Clients should display the option only when this field is present.

Each authorized submission reserves one request unit in the tenant’s operation window. This includes an abstention or a resubmission. The envelope reports remaining request capacity and its reset time. The calculation uses zero provider requests and zero LLM tokens. Token invoicing is outside this rehearsal.

## Parts maker fitment rehearsal

A test credential with `fitment:evaluate`, the operation entitlement `fitment.evaluate`, a quota policy, and the relevant manufacturer grant can call `POST /api/v1/fitment/evaluate`. Use the vehicle above and `partId` of `00000000-0000-4000-8000-000000000001`. The two fields are peers in the JSON request. The versioned intelligence endpoint accepts the same fields plus `product: "PARTS"`. Render the fitment status, matching evidence and unresolved attributes. A missing year leaves a year-specific application conditional. A potentially applicable exclusion with an unknown qualifier leaves fitment unresolved. Both paths use the same synthetic catalog in test mode.
