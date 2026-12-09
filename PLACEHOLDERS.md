# Developer homepage placeholders

Replace evidence placeholders with internally reviewed and approved values before treating the homepage as publication-ready. The optional benchmark and buyer workflow exhibits mark unknowns with double braces. The chart JSON holds nulls so missing observations cannot look like measured results.

| Placeholder | Location | Required evidence or approval |
| --- | --- | --- |
| `{{METRIC: fitment accuracy %}}` | Benchmarks | Measured accuracy for both workflows, including denominator and handling of unresolved cases. |
| `{{METRIC: seconds per case}}` | Benchmarks | Measured time for both workflows using the same cases and elapsed-time definition. |
| `{{DATASET: evaluated case count and mix}}` | Benchmark methodology | Case count and representative vehicle, configuration, and part mix. |
| `{{METRIC: maintenance priority agreement %}}` | Automaker use case | Agreement with reviewer-assigned maintenance priority. |
| `{{METRIC: confirmed catalog gaps per file}}` | Parts manufacturer use case | Confirmed gaps per reviewed file after catalog QA. |
| `{{METRIC: time to verified quote}}` | Parts retailer use case | Time to a reviewed, evidence-supported quote. |

## Illustrative fitment record

`app/developers/homepage-config.ts` holds the illustrative vehicle, masked VIN, work order, brake packages, reference `CAT-24 / 031`, and part number `BP-458-164A`. Swap them as a set so the service evidence and catalog rule continue to agree in the supported case. These identifiers are examples. The API snippets use the separate, existing documented API sandbox fixtures.

`app/developers/homepage-benchmarks.json` holds the benchmark series. Replace nulls with measured values and change the status after review. `app/developers/homepage-config.ts` also holds proposed commercial tier names and descriptions. Paid tiers route to pilot intake while recurring Stripe prices, commercial qualification, and entitlements are pending approval.
