# SupercarDash automotive intelligence pilot readiness

The evidence supports a synthetic demonstration and a narrowly scoped integration rehearsal. A confidential commercial pilot requires the gates below. Passing repository tests does not establish real-world Ferrari fitment accuracy.

## Capability assessment

| Area | Current evidence | Open gate and dependency |
| --- | --- | --- |
| Vehicle intelligence | Shared VIN and catalog resolution. vPIC powertrain attributes are explicitly factory data, with unknowns retained. | Validate variant coverage against the customer's reference vehicles. Customer data and validation. |
| Maintenance | Commercial service evaluation separates licensed schedule information from due status. Current production maintenance rules retain unknown commercial rights. | License and review an applicable schedule, then agree on customer service-history inputs. Licensing and customer participation. |
| Mechanical knowledge | Taxonomy, component relationships, and recommendation policy exist. The reviewed-knowledge repository works on isolated fixtures. The commercial benchmark gate still holds mechanic evaluation. | License and review the narrow service procedures, inspection requirements, and component relationships. Licensing and validation. |
| Parts discovery | Deterministic lookup and structured discovery use the selected catalog revision. | Validate naming, applications, duplicates, and SKU handling against authorized customer rows. Customer data and validation. |
| Fitment | Evidence checks support qualifiers, exclusions, conflicts, and unknown coverage. Commercial catalog-ID fitment and revision-based enquiry fitment still have different repository contracts. | Compare both paths on held-out cases and converge their application projections before treating them as equivalent. Engineering and validation. |
| Recommendations | Only supported basket candidates qualify. OEM, aftermarket, and price preferences operate on the resulting evidence. | Review safety-sensitive and ambiguous selections with the retailer. Customer participation and validation. |
| Parts basket | Deterministic quantities, package prices, currencies, freshness, edits, and reviewable drafts. | Verify the customer's stock semantics, freshness SLA, and quote review process. Customer participation and validation. |
| Agent orchestration | Bounded Groq extraction and deterministic result formatting. Existing vehicle, maintenance, fitment, and basket services remain callable. | Converge capability dispatch across enquiry and standalone intelligence endpoints. Engineering. |
| Source licensing and evidence | Source contract separates usage rights from technical review. Recall adapter captures campaign metadata internally using model-year scope. | Persist reviewer-approved permissions and evidence revisions for each production source. Manufacturer bulletin bodies and EPA bulk data are excluded. Licensing and engineering. |
| Enterprise API | Scoped vehicle, maintenance, fitment, enquiry, and versioned continuation paths exist. | Test a live customer credential against the authorized customer dataset and agreed volume. Customer participation and validation. |
| Client integration | Developer documentation and a Node server reference show initial enquiry, clarification, continuation, and basket projection. | Run the reference from the retailer's infrastructure and verify that credentials remain server-side. Customer participation and validation. |
| Security and privacy | Tenant authorization and dataset revisions remain enforced. Company enquiry fallback to Groq is disabled unless explicitly approved. | Confirm contract terms, information classification, approved data flow, retention settings, and deletion obligations. Security review and customer approval. |
| Provider cost and scalability | Call-level application reservations retain global limits. Diagnostics expose recorded usage and latency. Groq organization limits remain authoritative. | Measure latency, token use, blocking, and billable cost under the agreed pilot workload. Validation and commercial approval. |
| Commercial pilot evaluation | Synthetic Ferrari demo and regression cases cover supported, unsupported, conditional, stock, and basket behavior. | Obtain independently reviewed expected outcomes, held-out cases, and an approved real catalog. Customer participation and validation. |

## Source decisions

- NHTSA vPIC supplies manufacturer-reported identity. Factory values do not establish installed equipment or compatibility. [NHTSA vPIC API](https://vpic.nhtsa.dot.gov/api/)
- Recall results identify campaigns associated with a model year. An individual vehicle's open recall status requires a separate VIN-level check. The adapter preserves campaign identifiers, component labels, scope, and source links. Commercial return stays disabled until rights and applicability review are recorded. [NHTSA datasets and APIs](https://www.nhtsa.gov/nhtsa-datasets-and-apis)
- Manufacturer communications can identify documents and reported components. No bulletin text is imported and a bulletin does not establish a universal failure or maintenance interval. [NHTSA manufacturer communications](https://www.nhtsa.gov/vehicle-manufacturers/manufacturer-communications)
- EPA fuel economy vehicle records are a possible supporting source for powertrain disambiguation. Ingestion is deferred until a coverage comparison demonstrates incremental value and a reliable match key. [EPA fuel economy downloads](https://fueleconomy.gov/feg/download.shtml)
- Manufacturer and supplier records require documented permission to store, process, and return the licensed scope. Private application and inventory intake preserves supported qualifier, exclusion, and companion fields. Service schedules and technical document ingestion still need a reviewed workflow.
- Groq's published controls describe limited retention exceptions and an organization-level Zero Data Retention setting. The setting and applicable contract for this project still need verification before confidential inputs can be sent. [Groq data handling](https://console.groq.com/docs/your-data)

## Pilot acceptance

Start with approved Ferrari 458 and 488 replacement references. Agree on model years, exact brake equipment, supported categories, stock timestamp expectations, and human review responsibility. Exclude conversions and undocumented equipment. Review positive and negative applications independently, including exclusions, missing qualifiers, companion quantities, stale stock, and mixed-currency behavior. Confirm zero unsupported positive claims in the held-out acceptance set. Test denied access, idempotent retries, rate limits, and provider failure through the external customer integration. Record observed latency, token use, cost, reviewer disagreements, and processing terms before approval.

## Server reference

Set `SUPERCARDASH_API_KEY` and `SUPERCARDASH_DATASET_REVISION` in server secret storage. For the synthetic sandbox, run:

```sh
node scripts/retailer-parts-pilot.mjs \
  'I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only.' \
  'demonstration brake package A'
```

For company use, supply the approved customer revision and documented vehicle facts. Keep the credential and identifiers on the server. Reuse the same idempotency key only for retries of the same submission. The example intentionally never reserves inventory or sends a quote.

## Production verification — November 30, 2026

The three concise demo starters rendered in production. The basket starter returned the expected $950 synthetic total without spending an AI run. Two consecutive live requests against the synthetic catalog completed three seconds apart, without a minute-limit rejection.

| Synthetic enquiry | Expected and actual outcome | Provider calls | Planned tokens | Reported tokens | Recorded provider-path latency |
| --- | --- | --- | --- | --- | --- |
| Ignition leads for a 2018 Ferrari 488 GTB | Correctly withheld a recommendation because no reviewed application was present | 1 | 2,925 | 515 | 533 ms |
| Bonnet hinge bushings for a 2018 Ferrari 488 GTB | Correctly withheld a recommendation because no reviewed application was present | 1 | 2,932 | 529 | 511 ms |

The two live cases verify bounded execution and appropriate abstention. They do not measure positive real-world fitment accuracy, operating cost under load, or sustained throughput. The 1,500–2,500-token target is a planning range for ordinary, more involved enquiries. These two simple abstentions each used fewer than 550 reported tokens.

The release required no database migration. The linked Vercel Production environment had no existing `RECOVERY_AI_*` overrides. Existing projects with legacy overrides should set `RECOVERY_AI_ADMIN_DAILY_RUNS=50` and `RECOVERY_AI_MAX_DAILY_RUNS=80`. Keep `RECOVERY_AI_MAX_TOKENS_PER_MINUTE=7000` and `RECOVERY_AI_MAX_CONCURRENT_RUNS=1`. Company fallback requires the explicit enable flag and an approved organization allowlist. Keep both disabled until the processing review is complete.
