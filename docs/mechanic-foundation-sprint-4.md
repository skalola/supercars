# Sprint 4 · Partner API integration

This sprint rehearses two partner workflows over authenticated HTTP on the local production-mode build, with synthetic vehicles, generated credentials and an isolated database. All changes are local.

| Partner workflow | Previous build | Sprint result |
| --- | --- | --- |
| Service shop submits a measured circuit | The intelligence endpoint rejected the engineering input shape with HTTP 400. | The scoped pilot operation reuses the shared engineering calculation. A 12 V, 3 Ω heater returns 4 A. Remeasuring 6 Ω at the same voltage returns 2 A. An incomplete report abstains. |
| Parts maker checks the documented sample component | Standalone fitment returned HTTP 404 for the synthetic part served by intelligence evaluation. | Both routes now select the catalog by credential environment. The two sandbox responses return the same component, evidence and fitment decision. A missing model year keeps a year-specific match conditional. |

## Usage and access

The shop test submitted three authorized requests and verified three units in the shop’s usage bucket. A second organization with a different entitlement received a denial and accumulated zero units. A fourth submission to the first organization reached its quota. Each answered calculation and abstention used zero provider calls. Usage measures requests for this operation, and each resubmission uses capacity. The standard maintenance key continues to authorize the maintenance workflow only.

The parts test used both endpoint paths against the same four-request quota. The local retailer acceptance suite separately exercises scoped company catalogs, idempotent retries, stock and basket results, and reconciliation to a shadow statement. Actual payment collection and production customer acceptance remain open.

The fitment rule now checks the qualifiers on exclusions. A Spider-only exclusion cannot reject an identified Italia. If the body style is missing and an exclusion could apply, the answer identifies the missing variant. This also applies to the catalog-ID fitment path for live credentials.

## Acceptance boundary

All eight prior engineering transfer inquiries passed through the partner calculation adapter. The fixed internal A1–A8 evaluation remains 14 correct, 24 unanswered and zero incorrect out of 38. Commercial mechanic diagnosis remains behind its benchmark gate. A shop can try the calculation contract with separately provisioned credentials on an enabled non-production instance.

The final planned sprint is combined owner and commercial acceptance. It should record results on fresh inquiries, identify incorrect advice or unsupported fitment claims, reconcile usage, and give an explicit release decision.

[Server integration instructions](mechanic-developer-workflows.md) · [HTTP regression cases](../tests/e2e/partner-engineering.spec.ts) · [Shared engineering transfer checks](../tests/partner-engineering-review.test.ts)
